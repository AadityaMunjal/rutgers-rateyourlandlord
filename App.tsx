import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ServicesProvider } from './context/ServicesContext';
import { ClerkAuthProvider, StaticAuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import type { IApiService } from './services/interfaces';
import Header from './components/Header';
import Footer from './components/Footer';
import RequireAuth from './components/RequireAuth';
import ContactPage from './pages/ContactPage';
import TermsAndConditionsPage from './pages/TermsAndConditionsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import MainPage from './pages/MainPage';
import LandlordPage from './pages/LandlordPage';
import AddLandlordPage from './pages/AddLandlordPage';
import AddReviewPage from './pages/AddReviewPage';
import EditReviewPage from './pages/EditReviewPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import SsoCallbackPage from './pages/SsoCallbackPage';
import AuthUnavailablePage from './pages/AuthUnavailablePage';
import AdminPage from './pages/AdminPage';
import ResourcesPage from './pages/ResourcesPage';
import NotFoundPage from './pages/NotFoundPage';
import AboutPage from './pages/AboutPage';

export type AuthMode = 'clerk' | 'demo';

function AppContent({ authMode }: { authMode: AuthMode }) {
  const isDemo = authMode === 'demo';
  return (
    <div className="app-shell">
      <Header />
      {isDemo && (
        <div className="demo-banner">
          Demo mode — showing fake data. Set <code>VITE_CONVEX_URL</code> and <code>VITE_CLERK_PUBLISHABLE_KEY</code> in your <code>.env.local</code> to connect a real database and sign-in.
        </div>
      )}
      <main className="app-main">
        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/landlord/:id" element={<LandlordPage />} />
          <Route path="/landlord/:id/add-review" element={<RequireAuth><AddReviewPage /></RequireAuth>} />
          <Route path="/landlord/:id/review/:reviewId/edit" element={<RequireAuth><EditReviewPage /></RequireAuth>} />
          <Route path="/add-landlord" element={<RequireAuth><AddLandlordPage /></RequireAuth>} />
          <Route path="/login/*" element={isDemo ? <AuthUnavailablePage /> : <LoginPage />} />
          <Route path="/register/*" element={isDemo ? <AuthUnavailablePage /> : <RegisterPage />} />
          <Route path="/sso-callback" element={isDemo ? <AuthUnavailablePage /> : <SsoCallbackPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

/**
 * In 'clerk' mode, index.tsx must wrap this in ClerkProvider + ConvexProviderWithClerk.
 * In 'demo' mode it runs on its own with fake data and nobody signed in.
 */
function App({ api, authMode }: { api: IApiService; authMode: AuthMode }) {
  const AuthProvider = authMode === 'clerk' ? ClerkAuthProvider : StaticAuthProvider;
  return (
    <ServicesProvider api={api}>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <AppContent authMode={authMode} />
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ServicesProvider>
  );
}

export default App;
