import React from 'react';
import { SignIn } from '@clerk/react';

const LoginPage: React.FC = () => (
  <div className="form-page" style={{ display: 'flex', justifyContent: 'center' }}>
    <SignIn routing="path" path="/login" signUpUrl="/register" />
  </div>
);

export default LoginPage;
