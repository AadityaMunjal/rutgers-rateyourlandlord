import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useSignIn } from '@clerk/react';
import { useAuth } from '../context/AuthContext';
import {
  AuthCard, AuthField, FormAlert, GoogleButton, OrDivider, clerkErrorMessage, formLevelError, googleErrorMessage, ssoCallbackUrl,
  useFinishNavigate, useReturnTo,
} from '../components/auth/authUi';

type Step = 'password' | 'second-factor' | 'reset-request' | 'reset-code' | 'reset-password';
type CodeStrategy = 'email_code' | 'phone_code' | 'totp' | 'backup_code';

const CODE_PROMPTS: Record<CodeStrategy, string> = {
  email_code: 'We sent a verification code to your email.',
  phone_code: 'We sent a verification code to your phone.',
  totp: 'Enter the code from your authenticator app.',
  backup_code: 'Enter one of your backup codes.',
};

const LoginPage: React.FC = () => {
  const { signIn, errors, fetchStatus } = useSignIn();
  const { user } = useAuth();
  const returnTo = useReturnTo();
  const finishNavigate = useFinishNavigate(returnTo);

  const [step, setStep] = useState<Step>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [strategy, setStrategy] = useState<CodeStrategy>('email_code');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const busy = fetchStatus === 'fetching';
  const [searchParams] = useSearchParams();
  const continuing = searchParams.get('continue') === '1';
  const resumed = useRef(false);

  const goTo = (next: Step) => {
    setFormError(null);
    setNotice(null);
    setCode('');
    setStep(next);
  };

  /** Runs a Clerk call; shows its error and returns false if it failed. */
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

  const finish = async () => {
    await run(signIn.finalize({ navigate: finishNavigate }), []);
  };

  /** Sends a code (if the strategy needs one) for a second factor or a new-device check. */
  const sendSecondFactorCode = (s: CodeStrategy) =>
    s === 'email_code' ? signIn.mfa.sendEmailCode() : s === 'phone_code' ? signIn.mfa.sendPhoneCode() : Promise.resolve({ error: null });

  const startSecondFactor = async () => {
    const available = signIn.supportedSecondFactors.map(f => f.strategy);
    // Prefer an authenticator app, then email, then SMS. A new-device check offers only email or SMS.
    const chosen = (['totp', 'email_code', 'phone_code', 'backup_code'] as CodeStrategy[]).find(s => available.includes(s));
    if (!chosen) {
      setFormError('This account needs a verification method this site does not support yet.');
      return;
    }
    if (!(await run(sendSecondFactorCode(chosen), []))) return;
    setStrategy(chosen);
    goTo('second-factor');
  };

  const afterFirstFactor = async () => {
    switch (signIn.status) {
      case 'complete':
        return finish();
      case 'needs_second_factor':
      case 'needs_client_trust':
        return startSecondFactor();
      default:
        setFormError('We could not finish signing you in. Please try again.');
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(signIn.password({ emailAddress: email.trim(), password }), ['identifier', 'password'])) {
      await afterFirstFactor();
    }
  };

  const handleGoogle = async () => {
    // Clerk redirects to Google; on success the browser comes back to /sso-callback.
    setFormError(null);
    setNotice(null);
    const { error } = await signIn.sso({ strategy: 'oauth_google', redirectUrl: returnTo, redirectCallbackUrl: ssoCallbackUrl(returnTo) });
    setFormError(googleErrorMessage(error));
  };

  // Back from Google, but Clerk still wants a code (new device or two-step sign-in).
  useEffect(() => {
    if (!continuing || resumed.current) return;
    resumed.current = true; // StrictMode runs effects twice; send only one code.
    if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
      void startSecondFactor();
    } else if (errors.global?.length) {
      setFormError(clerkErrorMessage(errors.global[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuing]);

  const handleSecondFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    const params = { code: code.trim() };
    const call =
      strategy === 'email_code' ? signIn.mfa.verifyEmailCode(params)
      : strategy === 'phone_code' ? signIn.mfa.verifyPhoneCode(params)
      : strategy === 'totp' ? signIn.mfa.verifyTOTP(params)
      : signIn.mfa.verifyBackupCode(params);
    if (!(await run(call, ['code']))) return;
    if (signIn.status === 'complete') await finish();
    else setFormError('We could not finish signing you in. Please try again.');
  };

  const handleResend = async () => {
    if (await run(sendSecondFactorCode(strategy), [])) setNotice('A new code is on its way.');
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await run(signIn.create({ identifier: email.trim() }), ['identifier']))) return;
    if (!(await run(signIn.resetPasswordEmailCode.sendCode(), ['identifier']))) return;
    goTo('reset-code');
  };

  const handleResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() }), ['code'])) goTo('reset-password');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await run(signIn.resetPasswordEmailCode.submitPassword({ password: newPassword }), ['password']))) return;
    await afterFirstFactor();
  };

  if (user) return <Navigate to={returnTo} replace />;

  const backToSignIn = (
    <button type="button" className="btn-text" onClick={() => goTo('password')}>
      Back to sign in
    </button>
  );

  const banner = (
    <>
      <FormAlert message={formError} />
      {notice && <p className="auth-notice" role="status">{notice}</p>}
    </>
  );

  const submit = (label: string, busyLabel: string) => (
    <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={busy}>
      {busy ? busyLabel : label}
    </button>
  );

  if (step === 'second-factor') {
    return (
      <AuthCard title="Verify it's you" subtitle={CODE_PROMPTS[strategy]} footer={backToSignIn}>
        <form className="form-page__form auth-form" onSubmit={handleSecondFactor} noValidate>
          {banner}
          <AuthField
            id="signin-code" label="Verification code" value={code} onChange={e => setCode(e.target.value)}
            error={errors.fields.code} inputMode={strategy === 'backup_code' ? 'text' : 'numeric'}
            autoComplete="one-time-code" autoFocus required
          />
          {submit('Verify', 'Verifying…')}
          {(strategy === 'email_code' || strategy === 'phone_code') && (
            <button type="button" className="btn-text auth-resend" onClick={handleResend} disabled={busy}>
              Resend code
            </button>
          )}
        </form>
      </AuthCard>
    );
  }

  if (step === 'reset-request') {
    return (
      <AuthCard title="Reset your password" subtitle="Enter your email and we'll send you a code." footer={backToSignIn}>
        <form className="form-page__form auth-form" onSubmit={handleResetRequest} noValidate>
          {banner}
          <AuthField
            id="reset-email" label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)}
            error={errors.fields.identifier} autoComplete="email" autoFocus required
          />
          {submit('Send code', 'Sending…')}
        </form>
      </AuthCard>
    );
  }

  if (step === 'reset-code') {
    return (
      <AuthCard title="Check your email" subtitle={<>We sent a code to <strong>{email.trim()}</strong>.</>} footer={backToSignIn}>
        <form className="form-page__form auth-form" onSubmit={handleResetCode} noValidate>
          {banner}
          <AuthField
            id="reset-code" label="Verification code" value={code} onChange={e => setCode(e.target.value)}
            error={errors.fields.code} inputMode="numeric" autoComplete="one-time-code" autoFocus required
          />
          {submit('Continue', 'Checking…')}
        </form>
      </AuthCard>
    );
  }

  if (step === 'reset-password') {
    return (
      <AuthCard title="Choose a new password" footer={backToSignIn}>
        <form className="form-page__form auth-form" onSubmit={handleResetPassword} noValidate>
          {banner}
          <AuthField
            id="reset-new-password" label="New password" type="password" value={newPassword}
            onChange={e => setNewPassword(e.target.value)} error={errors.fields.password}
            autoComplete="new-password" autoFocus required
          />
          {submit('Save and sign in', 'Saving…')}
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Sign in"
      subtitle="Welcome back."
      footer={<>New here? <Link to="/register" state={{ from: returnTo }}>Create an account</Link></>}
    >
      <form className="form-page__form auth-form" onSubmit={handlePassword} noValidate>
        {banner}
        <GoogleButton onClick={handleGoogle} disabled={busy} />
        <OrDivider />
        <AuthField
          id="signin-email" label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)}
          error={errors.fields.identifier} autoComplete="email" autoFocus required
        />
        <div>
          <AuthField
            id="signin-password" label="Password" type="password" value={password}
            onChange={e => setPassword(e.target.value)} error={errors.fields.password}
            autoComplete="current-password" required
          />
          <button type="button" className="btn-text auth-forgot" onClick={() => goTo('reset-request')}>
            Forgot password?
          </button>
        </div>
        {submit('Sign in', 'Signing in…')}
      </form>
    </AuthCard>
  );
};

export default LoginPage;
