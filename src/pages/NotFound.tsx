import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { PageSEO } from "@/components/seo/PageSEO";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import apexLogo from "@/assets/apex-logo.png";

const NotFound = () => {
  const { t } = useTranslation();
  const location = useLocation();
  return (
    <main className="dark min-h-screen bg-background text-foreground flex flex-col">
      <PageSEO title={t('notFound.pageTitle')} description={t('notFound.description')} canonical={location.pathname} noindex />
      <header className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 font-semibold"><img src={apexLogo} alt="" className="w-10 h-10" />APEX Tracker</Link>
        <LanguageSwitcher />
      </header>
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 py-16">
        <p className="text-primary text-7xl font-bold mb-6">404</p>
        <h1 className="text-3xl md:text-4xl font-bold max-w-2xl">{t('notFound.title')}</h1>
        <p className="text-muted-foreground mt-4 mb-8">{t('notFound.description')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild><Link to="/">{t('notFound.home')}</Link></Button>
          <Button variant="outline" asChild><Link to="/#pricing">{t('notFound.pricing')}</Link></Button>
          <Button variant="ghost" asChild><Link to="/contact">{t('notFound.contact')}</Link></Button>
        </div>
      </section>
    </main>
  );
};
export default NotFound;
