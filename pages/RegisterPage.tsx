import React, { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useSignIn, useSignUp } from '@clerk/react';
import { useAuth } from '../context/AuthContext';
import {
  AuthCard, AuthField, FormAlert, GoogleButton, OrDivider, formLevelError, googleErrorMessage, ssoCallbackUrl, useFinishNavigate, useReturnTo,
} from '../components/auth/authUi';

type Step = 'details' | 'verify';

const RegisterPage: React.FC = () => {
  const { signUp, errors, fetchStatus } = useSignUp();
  // Google uses the sign-in flow for new and returning users alike; Clerk creates the account if needed.
  const { signIn, fetchStatus: signInFetchStatus } = useSignIn();
  const { user } = useAuth();
  const returnTo = useReturnTo();
  const finishNavigate = useFinishNavigate(returnTo);

  const [step, setStep] = useState<Step>('details');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const busy = fetchStatus === 'fetching' || signInFetchStatus === 'fetching';
  const [searchParams] = useSearchParams();
  const continuing = searchParams.get('continue') === '1';

  const run = async (call: Promise<{ error: unknown }>, fieldsOnScreen: string[]) => {
    setFormError(null);
    setNotice(null);
    const { error } = await call;
    if (error) {
      setFormError(formLevelError(error, fieldsOnScreen));
      return false;
    }
    return true;
  };

  const finishIfComplete = async () => {
    if (signUp.status === 'complete') {
      await run(signUp.finalize({ navigate: finishNavigate }), []);
      return;
    }
    // The Clerk app asks for something this form does not collect (e.g. a username or phone number).
    setFormError(missingFieldsMessage());
  };

  const missingFieldsMessage = () => {
    const missing = signUp.missingFields.join(', ');
    return missing
      ? `Your account needs more details than this form collects (${missing}). Check the Clerk sign-up settings.`
      : 'We could not finish creating your account. Please try again.';
  };

  // Back from Google, but the new account is missing something Clerk requires.
  useEffect(() => {
    if (continuing) setFormError(missingFieldsMessage());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuing]);

  const handleGoogle = async () => {
    setFormError(null);
    setNotice(null);
    const { error } = await signIn.sso({ strategy: 'oauth_google', redirectUrl: returnTo, redirectCallbackUrl: ssoCallbackUrl(returnTo) });
    setFormError(googleErrorMessage(error));
  };

  const handleDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields = ['email_address', 'password'];
    if (!(await run(signUp.password({ emailAddress: email.trim(), password }), fields))) return;
    if (signUp.unverifiedFields.includes('email_address')) {
      if (!(await run(signUp.verifications.sendEmailCode(), fields))) return;
      setCode('');
      setStep('verify');
      return;
    }
    await finishIfComplete();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await run(signUp.verifications.verifyEmailCode({ code: code.trim() }), ['code']))) return;
    await finishIfComplete();
  };

  const handleResend = async () => {
    if (await run(signUp.verifications.sendEmailCode(), [])) setNotice('A new code is on its way.');
  };

  if (user) return <Navigate to={returnTo} replace />;

  const banner = (
    <>
      <FormAlert message={formError} />
      {notice && <p className="auth-notice" role="status">{notice}</p>}
    </>
  );

  if (step === 'verify') {
    return (
      <AuthCard
        title="Verify your email"
        subtitle={<>We sent a code to <strong>{email.trim()}</strong>.</>}
        footer={
          <button type="button" className="btn-text" onClick={() => { setFormError(null); setNotice(null); setStep('details'); }}>
            Use a different email
          </button>
        }
      >
        <form className="form-page__form auth-form" onSubmit={handleVerify} noValidate>
          {banner}
          <AuthField
            id="signup-code" label="Verification code" value={code} onChange={e => setCode(e.target.value)}
            error={errors.fields.code} inputMode="numeric" autoComplete="one-time-code" autoFocus required
          />
          <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={busy}>
            {busy ? 'Verifying…' : 'Verify and continue'}
          </button>
          <button type="button" className="btn-text auth-resend" onClick={handleResend} disabled={busy}>
            Resend code
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle="Share what renting here is really like."
      footer={<>Already have an account? <Link to="/login" state={{ from: returnTo }}>Sign in</Link></>}
    >
      <form className="form-page__form auth-form" onSubmit={handleDetails} noValidate>
        {banner}
        <GoogleButton onClick={handleGoogle} disabled={busy} label="Sign up with Google" />
        <OrDivider />
        <AuthField
          id="signup-email" label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)}
          error={errors.fields.emailAddress} autoComplete="email" autoFocus required
        />
        <AuthField
          id="signup-password" label="Password" type="password" value={password}
          onChange={e => setPassword(e.target.value)} error={errors.fields.password}
          hint="At least 8 characters." autoComplete="new-password" required
        />
        {/* Clerk mounts its bot-protection challenge here when the app has it turned on. */}
        <div id="clerk-captcha" />
        <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="form-tos">
          By signing up you agree to our <Link to="/terms-and-conditions">Terms</Link> and{' '}
          <Link to="/privacy-policy">Privacy Policy</Link>.
        </p>
      </form>
    </AuthCard>
  );
};

export default RegisterPage;
