import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HandleSSOCallback } from '@clerk/react';
import LoadingSpinner from '../components/LoadingSpinner';
import { safeReturnPath, useFinishNavigate } from '../components/auth/authUi';

/**
 * Google sends people back here. Clerk finishes the sign-in (or creates the account),
 * then we go to the page they started from, or back to a form if Clerk needs one more step.
 */
const SsoCallbackPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnPath(params.get('to'));
  const finishNavigate = useFinishNavigate(returnTo);

  return (
    <div className="auth-callback">
      <LoadingSpinner />
      <HandleSSOCallback
        navigateToApp={finishNavigate}
        // A new-device code or second factor is still needed.
        navigateToSignIn={() => navigate('/login?continue=1', { replace: true, state: { from: returnTo } })}
        // The new account is missing something Clerk requires.
        navigateToSignUp={() => navigate('/register?continue=1', { replace: true, state: { from: returnTo } })}
      />
    </div>
  );
};

export default SsoCallbackPage;
