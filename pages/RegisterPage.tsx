import React from 'react';
import { SignUp } from '@clerk/react';

const RegisterPage: React.FC = () => (
  <div className="form-page" style={{ display: 'flex', justifyContent: 'center' }}>
    <SignUp routing="path" path="/register" signInUrl="/login" />
  </div>
);

export default RegisterPage;
