import { useState } from 'react';
import { getAttributionForSignup } from '@/lib/analytics/attribution';
import { trackRegistrationCompleted } from '@/lib/analytics/conversions';
import { Link } from 'react-router-dom';
import { COMPANY } from '@/config/company';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Lock, Mail, AlertCircle, ArrowLeft, Building2, User, Phone, Shield } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { validatePassword, isPasswordValid, mapAuthErrorToKey } from '@/lib/passwordValidation';
import { supabase } from '@/integrations/supabase/client';
import { readEdgeFunctionError, registrationErrorText } from '@/lib/edgeFunctionError';
import { toast } from '@/hooks/use-toast';
import apexLogo from '@/assets/apex-logo.png';

export function ManagerLoginScreen() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  
  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signIn } = useAuthContext();

  // Registration state
  const [regData, setRegData] = useState({
    companyName: '',
    kboNumber: '',
    btwNumber: '',
    exploitatieNummer: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    password: '',
  });
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [regError, setRegError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      setError(t('auth.fillAllFields'));
      return;
    }

    setIsLoading(true);
    try {
      const { error: signInError } = await signIn(email, password);
      if (signInError) {
        setError(t('auth.invalidCredentials'));
      }
    } catch (err) {
      setError(t('auth.errorOccurred'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    // Validation
    if (!regData.companyName || !regData.kboNumber || !regData.contactName || !regData.contactEmail || !regData.password) {
      setRegError(t('auth.fillAllFields'));
      return;
    }

    const { valid, failedKey } = validatePassword(regData.password);
    if (!valid && failedKey) {
      setRegError(t(`auth.resetPasswordPage.validation.${failedKey}`));
      return;
    }

    if (!termsAccepted) {
      setRegError(t('auth.manager.acceptTerms'));
      return;
    }

    setIsRegistering(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-manager-user', {
        body: {
          companyName: regData.companyName,
          kboNumber: regData.kboNumber,
          btwNumber: regData.btwNumber || null,
          exploitatieNummer: regData.exploitatieNummer || null,
          contactName: regData.contactName,
          contactEmail: regData.contactEmail,
          contactPhone: regData.contactPhone || null,
          password: regData.password,
          attribution: getAttributionForSignup(),
        },
      });

      if (error) {
        console.error('Registration error');
        const info = await readEdgeFunctionError(error);
        if (info.message || info.code) {
          setRegError(registrationErrorText(info, t));
        } else {
          const key = mapAuthErrorToKey(error);
          setRegError(t(`auth.resetPasswordPage.validation.${key}`));
        }
        return;
      }

      if (data?.error) {
        const key = mapAuthErrorToKey(data.error);
        setRegError(key === 'genericAuthError' ? data.error : t(`auth.resetPasswordPage.validation.${key}`));
        return;
      }

      if (data?.success !== true) {
        setRegError(t('auth.errorOccurred'));
        return;
      }
      trackRegistrationCompleted(data, null);

      // Account is meteen actief: onmiddellijk inloggen → onboarding-wizard.
      const { error: autoSignInError } = await signIn(regData.contactEmail, regData.password);
      if (autoSignInError) {
        setEmail(regData.contactEmail);
        setActiveTab('login');
        toast({ title: t('auth.manager.registrationSuccess'), description: t('auth.manager.registrationSuccessDesc') });
      }
    } catch (err) {
      console.error('Registration error:', err);
      setRegError(t('auth.errorOccurred'));
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-background">
      <div className="absolute top-12 mt-safe left-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/" className="gap-1.5">
            <ArrowLeft className="w-4 h-4" />
            {t('auth.back')}
          </Link>
        </Button>
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16 mx-auto mb-4" />
          <CardTitle className="text-3xl font-bold text-primary whitespace-nowrap">APEX Tracker</CardTitle>
          <p className="text-muted-foreground mt-2">{t('auth.manager.subtitle')}</p>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'login' | 'register')}>
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login">{t('auth.manager.tabLogin')}</TabsTrigger>
              <TabsTrigger value="register">{t('auth.manager.tabRegister')}</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">{t('common.email')}</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder={t('auth.manager.placeholder')}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">{t('common.password')}</Label>
                    <Link 
                      to="/forgot-password?return=/manager" 
                      className="text-sm text-primary hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10"
                      disabled={isLoading}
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
                  {isLoading ? t('auth.loggingIn') : t('auth.signIn')}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4">
                {/* Company Info */}
                <div className="space-y-2">
                  <Label htmlFor="reg-company">{t('registration.labels.companyName')} *</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-company"
                      type="text"
                      placeholder={t('registration.placeholders.companyName')}
                      value={regData.companyName}
                      onChange={(e) => setRegData({ ...regData, companyName: e.target.value })}
                      className="pl-10"
                      disabled={isRegistering}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="reg-kbo">{t('registration.labels.kboNumber')} *</Label>
                    <Input
                      id="reg-kbo"
                      type="text"
                      placeholder={t('registration.placeholders.kboNumber')}
                      value={regData.kboNumber}
                      onChange={(e) => setRegData({ ...regData, kboNumber: e.target.value })}
                      disabled={isRegistering}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-btw">{t('registration.labels.btwNumber')}</Label>
                    <Input
                      id="reg-btw"
                      type="text"
                      placeholder={t('registration.placeholders.btwNumber')}
                      value={regData.btwNumber}
                      onChange={(e) => setRegData({ ...regData, btwNumber: e.target.value })}
                      disabled={isRegistering}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-exploitatie">{t('manager.company.exploitatieNumber')}</Label>
                  <Input
                    id="reg-exploitatie"
                    type="text"
                    placeholder={t('manager.company.exploitatiePlaceholder')}
                    value={regData.exploitatieNummer}
                    onChange={(e) => setRegData({ ...regData, exploitatieNummer: e.target.value })}
                    disabled={isRegistering}
                  />
                </div>

                {/* Contact Info */}
                <div className="space-y-2">
                  <Label htmlFor="reg-name">{t('registration.labels.contactName')} *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-name"
                      type="text"
                      placeholder={t('registration.placeholders.contactName')}
                      value={regData.contactName}
                      onChange={(e) => setRegData({ ...regData, contactName: e.target.value })}
                      className="pl-10"
                      disabled={isRegistering}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-email">{t('common.email')} *</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder={t('auth.manager.placeholder')}
                      value={regData.contactEmail}
                      onChange={(e) => setRegData({ ...regData, contactEmail: e.target.value })}
                      className="pl-10"
                      disabled={isRegistering}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-phone">{t('common.phone')}</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-phone"
                      type="tel"
                      placeholder="+32 495 12 34 56"
                      value={regData.contactPhone}
                      onChange={(e) => setRegData({ ...regData, contactPhone: e.target.value })}
                      className="pl-10"
                      disabled={isRegistering}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-2">
                  <Label htmlFor="reg-password">{t('common.password')} *</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-password"
                      type="password"
                      placeholder={t('auth.resetPasswordPage.passwordHint')}
                      value={regData.password}
                      onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                      className="pl-10"
                      disabled={isRegistering}
                    />
                  </div>
                  <PasswordRequirements password={regData.password} className="mt-2" />
                </div>

                {/* Terms */}
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="reg-terms"
                    checked={termsAccepted}
                    onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                    disabled={isRegistering}
                  />
                  <label htmlFor="reg-terms" className="text-sm text-muted-foreground leading-tight">
                    {t('registration.labels.acceptTerms')}{' '}
                    <a href={`${COMPANY.url}/algemene-voorwaarden`} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
                      {t('registration.labels.termsLink')}
                    </a>{' '}
                    {t('registration.labels.and')}{' '}
                    <a href={`${COMPANY.url}/privacybeleid`} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
                      {t('registration.labels.privacyLink')}
                    </a>
                  </label>
                </div>

                {regError && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <AlertCircle className="h-4 w-4" />
                    <span>{regError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isRegistering || !isPasswordValid(regData.password) || !termsAccepted}
                >
                  {isRegistering ? t('common.saving') : t('auth.manager.registerButton')}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Shield className="h-3 w-3" />
                  <span>{t('registration.securityNote')}</span>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
