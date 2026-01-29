import { useMemo, useEffect } from 'react';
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
import SlaPage from '@/pages/SlaPage';
import DpaPage from '@/pages/DpaPage';
import StatusPage from '@/pages/StatusPage';
import ChironWetgevingPage from '@/pages/ChironWetgevingPage';
import ChironKoppelingPage from '@/pages/ChironKoppelingPage';
import ChironTaxiSoftwarePage from '@/pages/ChironTaxiSoftwarePage';
import ChironRitregistratiePage from '@/pages/ChironRitregistratiePage';
import ChironReadyTaxiPage from '@/pages/ChironReadyTaxiPage';
import ChironBoetesTaxiPage from '@/pages/ChironBoetesTaxiPage';
import ChironControlePage from '@/pages/ChironControlePage';
import ChironApiUitlegPage from '@/pages/ChironApiUitlegPage';
import ChironDigitaalVsFysiekPage from '@/pages/ChironDigitaalVsFysiekPage';
import NotFound from '@/pages/NotFound';

type AppType = 'driver' | 'manager' | 'admin' | 'main';

const getAppType = (): AppType => {
  const hostname = window.location.hostname;
  const urlParams = new URLSearchParams(window.location.search);
  
  // 1. Development/preview: ?subdomain= parameter gebruiken
  if (hostname === 'localhost' || hostname.includes('lovable.app')) {
    const forceSubdomain = urlParams.get('subdomain');
    if (forceSubdomain === 'driver') return 'driver';
    if (forceSubdomain === 'manager') return 'manager';
    if (forceSubdomain === 'admin') return 'admin';
    return 'main';
  }
  
  // 2. Productie subdomain detectie
  if (hostname.startsWith('driver.')) return 'driver';
  if (hostname.startsWith('manager.')) return 'manager';
  if (hostname.startsWith('admin.')) return 'admin';
  return 'main';
};

export const SubdomainRouter = () => {
  // Calculate appType once on mount to prevent recalculation on re-renders
  const appType = useMemo(() => {
    const type = getAppType();
    console.log('[SubdomainRouter] Calculated appType:', type);
    return type;
  }, []);

  useEffect(() => {
    console.log('[SubdomainRouter] Rendering with appType:', appType, 'path:', window.location.pathname);
  }, [appType]);

  if (appType === 'driver') {
    return (
      <Routes key="driver-routes">
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<DriverApp />} />
        <Route path="*" element={<DriverApp />} />
      </Routes>
    );
  }

  if (appType === 'manager') {
    return (
      <Routes key="manager-routes">
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<ManagerDashboard />} />
        <Route path="*" element={<ManagerDashboard />} />
      </Routes>
    );
  }

  if (appType === 'admin') {
    return (
      <Routes key="admin-routes">
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<AdminDashboard />} />
        <Route path="*" element={<AdminDashboard />} />
      </Routes>
    );
  }

  return (
    <Routes key="main-routes">
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/driver" element={<DriverApp />} />
      <Route path="/manager" element={<ManagerDashboard />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/" element={<OnboardingPage />} />
      <Route path="/algemene-voorwaarden" element={<TermsPage />} />
      <Route path="/privacybeleid" element={<PrivacyPage />} />
      <Route path="/cookiebeleid" element={<CookiePolicyPage />} />
      <Route path="/sla" element={<SlaPage />} />
      <Route path="/verwerkersovereenkomst" element={<DpaPage />} />
      <Route path="/status" element={<StatusPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/chiron-wetgeving" element={<ChironWetgevingPage />} />
      <Route path="/chiron-koppeling" element={<ChironKoppelingPage />} />
      <Route path="/chiron-taxi-software" element={<ChironTaxiSoftwarePage />} />
      <Route path="/chiron-ritregistratie" element={<ChironRitregistratiePage />} />
      <Route path="/chiron-ready-taxi" element={<ChironReadyTaxiPage />} />
      <Route path="/chiron-boetes-taxi" element={<ChironBoetesTaxiPage />} />
      <Route path="/chiron-controle-wat-te-doen" element={<ChironControlePage />} />
      <Route path="/chiron-api-uitleg" element={<ChironApiUitlegPage />} />
      <Route path="/chiron-digitaal-vs-fysiek" element={<ChironDigitaalVsFysiekPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
