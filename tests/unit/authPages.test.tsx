import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { StaticAuthProvider } from '../../context/AuthContext';

const noFieldErrors = () => ({
  fields: { identifier: null, password: null, code: null, emailAddress: null } as Record<string, unknown>,
  raw: null,
  global: null,
});

const ok = () => Promise.resolve({ error: null });
const fakeNavigate = ({ navigate }: { navigate: (p: { decorateUrl: (u: string) => string }) => void }) => {
  navigate({ decorateUrl: (u: string) => u });
  return ok();
};

let signIn: any;
let signUp: any;
let signInErrors = noFieldErrors();

vi.mock('@clerk/react', () => ({
  useSignIn: () => ({ signIn, errors: signInErrors, fetchStatus: 'idle' }),
  useSignUp: () => ({ signUp, errors: noFieldErrors(), fetchStatus: 'idle' }),
}));

import LoginPage from '../../pages/LoginPage';
import RegisterPage from '../../pages/RegisterPage';

const renderAt = (path: string, state?: unknown) =>
  render(
    <StaticAuthProvider>
      <MemoryRouter initialEntries={[{ pathname: path.split('?')[0], search: path.includes('?') ? `?${path.split('?')[1]}` : '', state }]}>
        <Routes>
          <Route path="/login/*" element={<LoginPage />} />
          <Route path="/register/*" element={<RegisterPage />} />
          <Route path="/" element={<div>Home page</div>} />
          <Route path="/add-landlord" element={<div>Add landlord page</div>} />
        </Routes>
      </MemoryRouter>
    </StaticAuthProvider>
  );

beforeEach(() => {
  signInErrors = noFieldErrors();
  signIn = {
    status: 'needs_identifier',
    supportedSecondFactors: [],
    password: vi.fn(async () => { signIn.status = 'complete'; return { error: null }; }),
    finalize: vi.fn(fakeNavigate),
    create: vi.fn(ok),
    sso: vi.fn(ok),
    mfa: { sendEmailCode: vi.fn(ok), verifyEmailCode: vi.fn(async () => { signIn.status = 'complete'; return { error: null }; }) },
    resetPasswordEmailCode: { sendCode: vi.fn(ok), verifyCode: vi.fn(ok), submitPassword: vi.fn(ok) },
  };
  signUp = {
    status: 'missing_requirements',
    missingFields: [],
    unverifiedFields: ['email_address'],
    password: vi.fn(ok),
    finalize: vi.fn(fakeNavigate),
    verifications: {
      sendEmailCode: vi.fn(ok),
      verifyEmailCode: vi.fn(async () => { signUp.status = 'complete'; return { error: null }; }),
    },
  };
});

describe('LoginPage', () => {
  it('signs in with email and password, then returns to the page that asked for login', async () => {
    renderAt('/login', { from: '/add-landlord' });
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22!');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(signIn.password).toHaveBeenCalledWith({ emailAddress: 'me@example.com', password: 'hunter22!' });
    expect(await screen.findByText('Add landlord page')).toBeInTheDocument();
  });

  it('shows a Clerk error that is not tied to a field as a banner', async () => {
    signIn.password = vi.fn(async () => ({ error: { errors: [{ code: 'x', message: 'Too many attempts', longMessage: 'Too many attempts. Try later.' }] } }));
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try later.');
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  it('shows field errors under the field', () => {
    signInErrors.fields.password = { code: 'form_password_incorrect', message: 'Password is incorrect.' };
    renderAt('/login');
    expect(screen.getByText('Password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
  });

  it('asks for an email code on a new device before finishing', async () => {
    signIn.password = vi.fn(async () => {
      signIn.status = 'needs_client_trust';
      signIn.supportedSecondFactors = [{ strategy: 'email_code' }];
      return { error: null };
    });
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22!');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText("Verify it's you")).toBeInTheDocument();
    expect(signIn.mfa.sendEmailCode).toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Verification code'), '424242');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(signIn.mfa.verifyEmailCode).toHaveBeenCalledWith({ code: '424242' });
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('resets a forgotten password with an emailed code', async () => {
    signIn.resetPasswordEmailCode.submitPassword = vi.fn(async () => { signIn.status = 'complete'; return { error: null }; });
    renderAt('/login');
    await userEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));

    expect(signIn.create).toHaveBeenCalledWith({ identifier: 'me@example.com' });
    await userEvent.type(await screen.findByLabelText('Verification code'), '111111');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await userEvent.type(await screen.findByLabelText('New password'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Save and sign in' }));

    expect(signIn.resetPasswordEmailCode.submitPassword).toHaveBeenCalledWith({ password: 'new-pass-123' });
    await waitFor(() => expect(signIn.finalize).toHaveBeenCalled());
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });
});

describe('Google sign-in', () => {
  it('sends the visitor to Google with a callback that remembers where they were going', async () => {
    renderAt('/login', { from: '/add-landlord' });
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(signIn.sso).toHaveBeenCalledWith({
      strategy: 'oauth_google',
      redirectUrl: '/add-landlord',
      redirectCallbackUrl: '/sso-callback?to=%2Fadd-landlord',
    });
  });

  it('explains plainly when Google is not turned on in Clerk', async () => {
    signIn.sso = vi.fn(async () => ({
      error: { errors: [{ code: 'form_param_value_invalid', message: 'oauth_google does not match one of the allowed values for parameter strategy', meta: { paramName: 'strategy' } }] },
    }));
    renderAt('/login');
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in is not available right now');
  });

  it('is offered on the sign-up page too', async () => {
    renderAt('/register');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up with Google' }));
    expect(signIn.sso).toHaveBeenCalledWith(expect.objectContaining({ strategy: 'oauth_google' }));
  });

  it('asks for the new-device code when Google sign-in comes back needing one', async () => {
    signIn.status = 'needs_client_trust';
    signIn.supportedSecondFactors = [{ strategy: 'email_code' }];
    renderAt('/login?continue=1');
    expect(await screen.findByText("Verify it's you")).toBeInTheDocument();
    expect(signIn.mfa.sendEmailCode).toHaveBeenCalledTimes(1);
  });
});

describe('RegisterPage', () => {
  it('creates the account, verifies the email code, then signs in', async () => {
    renderAt('/register');
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22!');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(signUp.password).toHaveBeenCalledWith({ emailAddress: 'new@example.com', password: 'hunter22!' });
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalled();
    await userEvent.type(await screen.findByLabelText('Verification code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledWith({ code: '123456' });
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('explains when the Clerk app needs fields the form does not collect', async () => {
    signUp.verifications.verifyEmailCode = vi.fn(async () => {
      signUp.missingFields = ['username'];
      return { error: null };
    });
    renderAt('/register');
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22!');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await userEvent.type(await screen.findByLabelText('Verification code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('username');
    expect(signUp.finalize).not.toHaveBeenCalled();
  });
});
