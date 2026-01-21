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
import NotFound from '@/pages/NotFound';
import ActivateDriverPage from '@/pages/ActivateDriverPage';
import ActivateManagerPage from '@/pages/ActivateManagerPage';
import ActivateAdminPage from '@/pages/ActivateAdminPage';
import ResetDevicePage from '@/pages/ResetDevicePage';

type AppType = 'driver' | 'manager' | 'admin' | 'main';

const getAppType = (): AppType => {
  const hostname = window.location.hostname;
  const urlParams = new URLSearchParams(window.location.search);
  
  // 1. Check URL parameter ?app= (voor PWA start_url)
  const appParam = urlParams.get('app');
  if (appParam === 'driver' || appParam === 'manager' || appParam === 'admin') {
    localStorage.setItem('apex_app_type', appParam);
    return appParam;
  }
  
  // 2. Development/preview: ALLEEN ?subdomain= parameter gebruiken
  if (hostname === 'localhost' || hostname.includes('lovable.app')) {
    const forceSubdomain = urlParams.get('subdomain');
    if (forceSubdomain === 'driver') return 'driver';
    if (forceSubdomain === 'manager') return 'manager';
    if (forceSubdomain === 'admin') return 'admin';
    // GEEN localStorage check in development - altijd main
    return 'main';
  }
  
  // 3. Productie: Check localStorage (voor PWA navigatie)
  const storedAppType = localStorage.getItem('apex_app_type');
  if (storedAppType === 'driver' || storedAppType === 'manager' || storedAppType === 'admin') {
    return storedAppType;
  }
  
  // 4. Productie subdomain detectie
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

  if (appType === 'manager') {
    return (
      <Routes key="manager-routes">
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

  if (appType === 'admin') {
    return (
      <Routes key="admin-routes">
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

  return (
    <Routes key="main-routes">
      <Route path="/activate-driver" element={<ActivateDriverPage />} />
      <Route path="/activate-manager" element={<ActivateManagerPage />} />
      <Route path="/activate-admin" element={<ActivateAdminPage />} />
      <Route path="/reset-device" element={<ResetDevicePage />} />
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
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};