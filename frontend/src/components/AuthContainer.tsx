import React, { useState } from 'react';
import { Login } from '../pages/Login';
import { Register } from '../pages/Register';

type AuthPage = 'login' | 'register';

export function AuthContainer() {
  const [currentPage, setCurrentPage] = useState<AuthPage>('login');

  const handleGoToRegister = () => {
    setCurrentPage('register');
  };

  const handleGoToLogin = () => {
    setCurrentPage('login');
  };

  return (
    <>
      {currentPage === 'login' && (
        <Login onGoToRegister={handleGoToRegister} />
      )}
      {currentPage === 'register' && (
        <Register onGoToLogin={handleGoToLogin} />
      )}
    </>
  );
}
