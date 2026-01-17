import { useMemo } from 'react';
import { Routes, Route } from 'react-router-dom';
import DriverApp from '@/pages/DriverApp';
import ManagerDashboard from '@/pages/ManagerDashboard';
import AdminDashboard from '@/pages/AdminDashboard';
import OnboardingPage from '@/pages/OnboardingPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import TermsPage from '@/pages/TermsPage';
import PrivacyPage from '@/pages/PrivacyPage';
import CookiePolicyPage from '@/pages/CookiePolicyPage';
import ContactPage from '@/pages/ContactPage';
import NotFound from '@/pages/NotFound';
import ActivateDriverPage from '@/pages/ActivateDriverPage';
import ActivateManagerPage from '@/pages/ActivateManagerPage';
import ActivateAdminPage from '@/pages/ActivateAdminPage';
import ResetDevicePage from '@/pages/ResetDevicePage';

type AppType = 'driver' | 'manager' | 'admin' | 'main';

const getAppType = (): AppType => {
  const hostname = window.location.hostname;
  
  // Check localStorage eerst voor device activation (PWA support)
  const storedAppType = localStorage.getItem('apex_app_type');
  if (storedAppType === 'driver' || storedAppType === 'manager' || storedAppType === 'admin') {
    return storedAppType;
  }
  
  // Development/preview ondersteuning via query parameter
  if (hostname === 'localhost' || hostname.includes('lovable.app')) {
    const urlParams = new URLSearchParams(window.location.search);
    const forceSubdomain = urlParams.get('subdomain');
    if (forceSubdomain === 'driver') return 'driver';
    if (forceSubdomain === 'manager') return 'manager';
    if (forceSubdomain === 'admin') return 'admin';
    return 'main';
  }
  
  // Productie subdomain detectie
  if (hostname.startsWith('driver.')) return 'driver';
  if (hostname.startsWith('manager.')) return 'manager';
  if (hostname.startsWith('admin.')) return 'admin';
  return 'main';
};

export const SubdomainRouter = () => {
  const appType = useMemo(() => getAppType(), []);

  // Driver app
  if (appType === 'driver') {
    return (
      <Routes>
        <Route path="/activate-driver" element={<ActivateDriverPage />} />
        <Route path="/activate-manager" element={<ActivateManagerPage />} />
        <Route path="/activate-admin" element={<ActivateAdminPage />} />
        <Route path="/reset-device" element={<ResetDevicePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<DriverApp />} />
        <Route path="*" element={<DriverApp />} />
      </Routes>
    );
  }

  // Manager dashboard
  if (appType === 'manager') {
    return (
      <Routes>
        <Route path="/activate-driver" element={<ActivateDriverPage />} />
        <Route path="/activate-manager" element={<ActivateManagerPage />} />
        <Route path="/activate-admin" element={<ActivateAdminPage />} />
        <Route path="/reset-device" element={<ResetDevicePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<ManagerDashboard />} />
        <Route path="*" element={<ManagerDashboard />} />
      </Routes>
    );
  }

  // Admin dashboard
  if (appType === 'admin') {
    return (
      <Routes>
        <Route path="/activate-driver" element={<ActivateDriverPage />} />
        <Route path="/activate-manager" element={<ActivateManagerPage />} />
        <Route path="/activate-admin" element={<ActivateAdminPage />} />
        <Route path="/reset-device" element={<ResetDevicePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<AdminDashboard />} />
        <Route path="*" element={<AdminDashboard />} />
      </Routes>
    );
  }

  // Hoofddomein: publieke pagina's + activatie routes
  return (
    <Routes>
      <Route path="/activate-driver" element={<ActivateDriverPage />} />
      <Route path="/activate-manager" element={<ActivateManagerPage />} />
      <Route path="/activate-admin" element={<ActivateAdminPage />} />
      <Route path="/reset-device" element={<ResetDevicePage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/" element={<OnboardingPage />} />
      <Route path="/algemene-voorwaarden" element={<TermsPage />} />
      <Route path="/privacybeleid" element={<PrivacyPage />} />
      <Route path="/cookiebeleid" element={<CookiePolicyPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
