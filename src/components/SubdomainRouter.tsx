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

type SubdomainType = 'driver' | 'manager' | 'admin' | 'main';

const getSubdomain = (): SubdomainType => {
  const hostname = window.location.hostname;
  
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
  const subdomain = useMemo(() => getSubdomain(), []);

  // Driver subdomain: alleen driver app
  if (subdomain === 'driver') {
    return (
      <Routes>
        <Route path="/" element={<DriverApp />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<DriverApp />} />
      </Routes>
    );
  }

  // Manager subdomain: alleen manager dashboard
  if (subdomain === 'manager') {
    return (
      <Routes>
        <Route path="/" element={<ManagerDashboard />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<ManagerDashboard />} />
      </Routes>
    );
  }

  // Admin subdomain: alleen admin dashboard
  if (subdomain === 'admin') {
    return (
      <Routes>
        <Route path="/" element={<AdminDashboard />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<AdminDashboard />} />
      </Routes>
    );
  }

  // Hoofddomein: publieke pagina's
  return (
    <Routes>
      <Route path="/" element={<OnboardingPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/algemene-voorwaarden" element={<TermsPage />} />
      <Route path="/privacybeleid" element={<PrivacyPage />} />
      <Route path="/cookiebeleid" element={<CookiePolicyPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
