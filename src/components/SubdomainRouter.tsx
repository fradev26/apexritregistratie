import { useMemo } from 'react';
import { Routes, Route } from 'react-router-dom';
import DriverApp from '@/pages/DriverApp';
import ManagerDashboard from '@/pages/ManagerDashboard';
import AdminDashboard from '@/pages/AdminDashboard';
import OnboardingPage from '@/pages/OnboardingPage';
import CrmLogin from '@/pages/CrmLogin';
import CrmDashboard from '@/pages/CrmDashboard';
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
import TaxiBedrijfStartenPage from '@/pages/TaxiBedrijfStartenPage';
import ChironKoppelingPage from '@/pages/ChironKoppelingPage';
import ChironTaxiSoftwarePage from '@/pages/ChironTaxiSoftwarePage';
import ChironRitregistratiePage from '@/pages/ChironRitregistratiePage';
import ChironReadyTaxiPage from '@/pages/ChironReadyTaxiPage';
import ChironBoetesTaxiPage from '@/pages/ChironBoetesTaxiPage';
import ChironControlePage from '@/pages/ChironControlePage';
import ChironApiUitlegPage from '@/pages/ChironApiUitlegPage';
import ChironDigitaalVsFysiekPage from '@/pages/ChironDigitaalVsFysiekPage';
import TaxiSoftwarePage from '@/pages/TaxiSoftwarePage';
import RittenregistratiePage from '@/pages/RittenregistratiePage';
import FleetManagementPage from '@/pages/FleetManagementPage';
import VoertuigbeheerPage from '@/pages/VoertuigbeheerPage';
import DashboardFeaturePage from '@/pages/DashboardFeaturePage';
import GpsTrackingPage from '@/pages/GpsTrackingPage';
import ApiIntegratiePage from '@/pages/ApiIntegratiePage';
import RittenplanningPage from '@/pages/RittenplanningPage';
import TaxibedrijvenPage from '@/pages/TaxibedrijvenPage';
import NotFound from '@/pages/NotFound';
// Blog pages
import BlogIndexPage from '@/pages/blog/BlogIndexPage';
import ChironWetgevingArticle from '@/pages/blog/articles/ChironWetgevingArticle';
import AutomatischeRitregistratieArticle from '@/pages/blog/articles/AutomatischeRitregistratieArticle';
import BoetesVermijdenArticle from '@/pages/blog/articles/BoetesVermijdenArticle';
import FleetManagementArticle from '@/pages/blog/articles/FleetManagementArticle';
import ApiIntegratieArticle from '@/pages/blog/articles/ApiIntegratieArticle';
import ComplianceVlaanderenArticle from '@/pages/blog/articles/ComplianceVlaanderenArticle';
import VeelgemaakteFoutenArticle from '@/pages/blog/articles/VeelgemaakteFoutenArticle';
import BestPracticesArticle from '@/pages/blog/articles/BestPracticesArticle';
import ControleVoorbereidenArticle from '@/pages/blog/articles/ControleVoorbereidenArticle';
import DigitaliseringArticle from '@/pages/blog/articles/DigitaliseringArticle';
import RitregistratieVerplichtArticle from '@/pages/blog/articles/RitregistratieVerplichtArticle';
import ExploitatievergunningArticle from '@/pages/blog/articles/ExploitatievergunningArticle';
import TaxiBoetesBelgieArticle from '@/pages/blog/articles/TaxiBoetesBelgieArticle';
import UnsubscribePage from '@/pages/UnsubscribePage';
import PublicBookingPage from '@/pages/PublicBookingPage';
import { isNative } from '@/lib/native';

type AppType = 'driver' | 'manager' | 'admin' | 'main';

const getAppType = (): AppType => {
  // 0. Native iOS app (bundled, hostname = localhost): always the driver app
  if (isNative()) return 'driver';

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
  const appType = useMemo(() => getAppType(), []);

  if (appType === 'driver') {
    return (
      <Routes key="driver-routes">
        <Route path="/book/:slug" element={<PublicBookingPage />} />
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
        <Route path="/book/:slug" element={<PublicBookingPage />} />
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
        <Route path="/book/:slug" element={<PublicBookingPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<AdminDashboard />} />
        <Route path="*" element={<AdminDashboard />} />
      </Routes>
    );
  }

  return (
    <Routes key="main-routes">
      <Route path="/book/:slug" element={<PublicBookingPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/crm/login" element={<CrmLogin />} />
      <Route path="/crm" element={<CrmDashboard />} />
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
      <Route path="/taxibedrijf-starten" element={<TaxiBedrijfStartenPage />} />
      <Route path="/chiron-koppeling" element={<ChironKoppelingPage />} />
      <Route path="/chiron-taxi-software" element={<ChironTaxiSoftwarePage />} />
      <Route path="/chiron-ritregistratie" element={<ChironRitregistratiePage />} />
      <Route path="/chiron-ready-taxi" element={<ChironReadyTaxiPage />} />
      <Route path="/chiron-boetes-taxi" element={<ChironBoetesTaxiPage />} />
      <Route path="/chiron-controle-wat-te-doen" element={<ChironControlePage />} />
      <Route path="/chiron-api-uitleg" element={<ChironApiUitlegPage />} />
      <Route path="/chiron-digitaal-vs-fysiek" element={<ChironDigitaalVsFysiekPage />} />
      {/* Commercial landing pages */}
      <Route path="/taxi-software" element={<TaxiSoftwarePage />} />
      <Route path="/rittenregistratie" element={<RittenregistratiePage />} />
      <Route path="/fleet-management" element={<FleetManagementPage />} />
      <Route path="/voertuigbeheer" element={<VoertuigbeheerPage />} />
      {/* Feature pages */}
      <Route path="/dashboard" element={<DashboardFeaturePage />} />
      <Route path="/gps-tracking" element={<GpsTrackingPage />} />
      <Route path="/api-integratie" element={<ApiIntegratiePage />} />
      <Route path="/rittenplanning" element={<RittenplanningPage />} />
      {/* Sector page */}
      <Route path="/taxibedrijven" element={<TaxibedrijvenPage />} />
      {/* Blog routes */}
      <Route path="/blog" element={<BlogIndexPage />} />
      <Route path="/blog/chiron-wetgeving-belgie-2024" element={<ChironWetgevingArticle />} />
      <Route path="/blog/automatische-ritregistratie-voordelen" element={<AutomatischeRitregistratieArticle />} />
      <Route path="/blog/chiron-boetes-vermijden" element={<BoetesVermijdenArticle />} />
      <Route path="/blog/fleet-management-tips" element={<FleetManagementArticle />} />
      <Route path="/blog/chiron-api-integratie-gids" element={<ApiIntegratieArticle />} />
      <Route path="/blog/taxi-compliance-vlaanderen" element={<ComplianceVlaanderenArticle />} />
      <Route path="/blog/veelgemaakte-chiron-fouten" element={<VeelgemaakteFoutenArticle />} />
      <Route path="/blog/ritregistratie-best-practices" element={<BestPracticesArticle />} />
      <Route path="/blog/chiron-controle-voorbereiden" element={<ControleVoorbereidenArticle />} />
      <Route path="/blog/digitalisering-taxibedrijf" element={<DigitaliseringArticle />} />
      <Route path="/blog/ritregistratie-verplicht-belgie" element={<RitregistratieVerplichtArticle />} />
      <Route path="/blog/exploitatievergunning-uitleg" element={<ExploitatievergunningArticle />} />
      <Route path="/blog/taxi-boetes-belgie" element={<TaxiBoetesBelgieArticle />} />
      <Route path="/unsubscribe" element={<UnsubscribePage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
