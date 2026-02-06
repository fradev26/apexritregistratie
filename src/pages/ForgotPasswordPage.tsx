import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Mail, AlertCircle, CheckCircle2, ArrowLeft, Building2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import apexLogo from '@/assets/apex-logo.png';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('return') || '/manager';
  const prefillEmail = searchParams.get('email') || '';
  
  const [email, setEmail] = useState(prefillEmail);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [fradesSuccess, setFradesSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!email) {
      setError(t('auth.forgotPasswordPage.emailRequired'));
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError(t('auth.forgotPasswordPage.emailInvalid'));
      return;
    }

    setIsLoading(true);
    try {
      // Check for @frades.be domain - special flow
      if (email.toLowerCase().trim().endsWith('@frades.be')) {
        const { data, error: fradesError } = await supabase.functions.invoke('reset-frades-password', {
          body: { email: email.toLowerCase().trim() }
        });
        
        if (fradesError) {
          console.error('Frades reset error:', fradesError);
          setError(t('auth.errorOccurred'));
        } else {
          setFradesSuccess(true);
        }
        return;
      }

      // Standard Supabase reset flow for other emails
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      
      if (resetError) {
        console.error('Password reset error:', resetError);
        // Don't reveal if email exists or not for security
        setError(t('auth.errorOccurred'));
      } else {
        setSuccess(true);
      }
    } catch (err) {
      setError(t('auth.errorOccurred'));
    } finally {
      setIsLoading(false);
    }
  };

  const getReturnLabel = () => {
    if (returnTo === '/driver') return t('auth.forgotPasswordPage.driverLogin');
    if (returnTo === '/admin') return t('auth.forgotPasswordPage.adminLogin');
    return t('auth.forgotPasswordPage.managerLogin');
  };

  // Special success state for @frades.be emails
  if (fradesSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background relative">
        <Helmet>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="absolute top-4 right-4">
          <LanguageSwitcher variant="outline" />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16 mx-auto mb-4" />
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">{t('auth.forgotPasswordPage.fradesSuccess.title')}</CardTitle>
            <CardDescription className="mt-2">
              {t('auth.forgotPasswordPage.fradesSuccess.message')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Link to={returnTo}>
              <Button variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('auth.forgotPasswordPage.backTo')} {getReturnLabel()}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background relative">
        <Helmet>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="absolute top-4 right-4">
          <LanguageSwitcher variant="outline" />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16 mx-auto mb-4" />
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6 text-green-600" />
            </div>
            <CardTitle className="text-2xl font-bold">{t('auth.forgotPasswordPage.success.title')}</CardTitle>
            <CardDescription className="mt-2">
              {t('auth.forgotPasswordPage.success.messagePrefix')}
              <strong>{email}</strong>
              {t('auth.forgotPasswordPage.success.messageSuffix')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground text-center">
              {t('auth.forgotPasswordPage.success.checkSpam')}
            </p>
            <Link to={returnTo}>
              <Button variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('auth.forgotPasswordPage.backTo')} {getReturnLabel()}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background relative">
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="absolute top-4 right-4">
        <LanguageSwitcher variant="outline" />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16 mx-auto mb-4" />
          <CardTitle className="text-2xl font-bold">{t('auth.forgotPasswordPage.title')}</CardTitle>
          <CardDescription>
            {t('auth.forgotPasswordPage.subtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t('auth.forgotPasswordPage.emailLabel')}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder={t('auth.emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  disabled={isLoading}
                  autoFocus
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? t('auth.forgotPasswordPage.sending') : t('auth.forgotPasswordPage.sendLink')}
            </Button>

            <Link to={returnTo}>
              <Button variant="ghost" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('auth.forgotPasswordPage.backTo')} {getReturnLabel()}
              </Button>
            </Link>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
