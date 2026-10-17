import { useState } from 'react';
import { isNative } from '@/lib/native';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Lock, Mail, AlertCircle, ArrowLeft, Info } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import apexLogo from '@/assets/apex-logo.png';
import { InstallAppBanner } from '@/components/InstallAppBanner';
import { PrivacyPolicyLink } from '@/components/shared/PrivacyPolicyLink';

export function DriverLoginScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signIn } = useAuthContext();

  const handleSubmit = async (e: React.FormEvent) => {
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

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 pt-safe pb-safe bg-background">
      {!isNative() && <div className="absolute top-12 mt-safe left-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/" className="gap-1.5">
            <ArrowLeft className="w-4 h-4" />
            {t('auth.back')}
          </Link>
        </Button>
      </div>}
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16 mx-auto mb-4" />
          <CardTitle className="text-3xl font-bold text-primary whitespace-nowrap">APEX Tracker</CardTitle>
          <p className="text-muted-foreground mt-2">{t('auth.driver.subtitle')}</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t('common.email')}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder={t('auth.driver.placeholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t('common.password')}</Label>
                <Link 
                  to="/forgot-password?return=/driver" 
                  className="text-sm text-primary hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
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

          {/* Info banner for drivers */}
          <Alert className="border-primary/20 bg-primary/5">
            <Info className="h-4 w-4 text-primary" />
            <AlertTitle className="text-sm font-medium">
              {t('auth.driver.noAccountTitle')}
            </AlertTitle>
            <AlertDescription className="text-sm text-muted-foreground">
              {t('auth.driver.noAccountMessage')}
            </AlertDescription>
          </Alert>

          <InstallAppBanner />

          <div className="text-center">
            <PrivacyPolicyLink />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
