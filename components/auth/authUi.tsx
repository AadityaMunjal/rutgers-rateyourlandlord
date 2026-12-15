import React, { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/** Shared pieces for the custom Clerk sign-in and sign-up screens. */

type MaybeClerkError = {
  message?: string;
  longMessage?: string;
  errors?: { message?: string; longMessage?: string; meta?: { paramName?: string } }[];
} | null | undefined;

/** Turns whatever Clerk returned into one sentence a visitor can read. */
export function clerkErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const err = error as MaybeClerkError;
  if (!err) return fallback;
  const first = err.errors?.[0];
  return first?.longMessage || first?.message || err.longMessage || err.message || fallback;
}

/**
 * The message for the banner above the form, or null when the error belongs to a field
 * already on screen (useSignIn/useSignUp put those under the field, via `errors.fields`).
 */
export function formLevelError(error: unknown, fieldsOnScreen: string[]): string | null {
  if (!error) return null;
  const param = (error as MaybeClerkError)?.errors?.[0]?.meta?.paramName;
  if (param && fieldsOnScreen.includes(param)) return null;
  return clerkErrorMessage(error);
}

/** Only same-site paths, so a crafted link cannot bounce someone to another site after sign-in. */
export function safeReturnPath(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
}

/** Where to go once signed in: the page RequireAuth bounced the visitor from, else home. */
export function useReturnTo(): string {
  const location = useLocation();
  return safeReturnPath((location.state as { from?: unknown } | null)?.from);
}

/** Clerk rejects the "oauth_google" strategy when Google is not turned on in its dashboard. */
export function googleErrorMessage(error: unknown): string | null {
  if (!error) return null;
  const param = (error as MaybeClerkError)?.errors?.[0]?.meta?.paramName;
  if (param === 'strategy') return 'Google sign-in is not available right now. Please use your email and password.';
  return clerkErrorMessage(error);
}

/** Clerk's page for finishing Google sign-in; it carries the return path along. */
export const SSO_CALLBACK_PATH = '/sso-callback';
export const ssoCallbackUrl = (returnTo: string) => `${SSO_CALLBACK_PATH}?to=${encodeURIComponent(returnTo)}`;

export const GoogleButton: React.FC<{ onClick: () => void; disabled?: boolean; label?: string }> = ({
  onClick,
  disabled,
  label = 'Continue with Google',
}) => (
  <button type="button" className="btn btn-lg btn-full auth-google" onClick={onClick} disabled={disabled}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
    {label}
  </button>
);

export const OrDivider: React.FC = () => (
  <div className="auth-divider" role="separator">
    <span>or</span>
  </div>
);

type Decorate = { decorateUrl: (url: string) => string };

/** Builds the `navigate` callback Clerk's finalize() calls once the session is active. */
export function useFinishNavigate(destination: string) {
  const navigate = useNavigate();
  return useCallback(
    ({ decorateUrl }: Decorate) => {
      const url = decorateUrl(destination);
      // decorateUrl can return an absolute URL (Safari cookie refresh); that needs a full page load.
      if (url.startsWith('http')) window.location.href = url;
      else navigate(url, { replace: true });
    },
    [destination, navigate]
  );
}

export const AuthCard: React.FC<{ title: string; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }> = ({
  title,
  subtitle,
  children,
  footer,
}) => (
  <div className="form-page auth-page">
    <h1 className="form-page__title">{title}</h1>
    {subtitle && <p className="form-page__subtitle auth-page__subtitle">{subtitle}</p>}
    {children}
    {footer && <p className="auth-page__footer">{footer}</p>}
  </div>
);

export const FormAlert: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div className="auth-alert" role="alert">
      {message}
    </div>
  ) : null;

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string;
  label: string;
  error?: { message?: string; longMessage?: string } | null;
  hint?: string;
};

export const AuthField: React.FC<FieldProps> = ({ id, label, error, hint, ...input }) => {
  const message = error ? error.longMessage || error.message : null;
  const describedBy = message ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="form-group auth-field">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`form-input${message ? ' form-input--invalid' : ''}`}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {message ? (
        <p id={`${id}-error`} className="auth-field__error">
          {message}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="form-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
};
