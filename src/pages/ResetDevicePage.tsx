import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, RotateCcw, Smartphone, User, Users, Shield } from 'lucide-react';

const ResetDevicePage = () => {
  const navigate = useNavigate();
  const [isReset, setIsReset] = useState(false);
  const currentAppType = localStorage.getItem('apex_app_type');

  const getAppTypeName = (type: string | null) => {
    switch (type) {
      case 'driver': return 'Chauffeur App';
      case 'manager': return 'Manager Dashboard';
      case 'admin': return 'Admin Dashboard';
      default: return 'Niet geconfigureerd';
    }
  };

  const handleReset = () => {
    localStorage.removeItem('apex_app_type');
    setIsReset(true);
  };

  const handleActivate = (type: 'driver' | 'manager' | 'admin') => {
    navigate(`/activate-${type}`);
  };

  const handleGoToMain = () => {
    navigate('/');
  };

  if (isReset) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              <RotateCcw className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl">Apparaat Gereset</CardTitle>
            <CardDescription>
              Kies welke app je op dit apparaat wilt gebruiken
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              onClick={() => handleActivate('driver')} 
              variant="outline" 
              className="w-full justify-start gap-3 h-auto py-4"
            >
              <User className="h-5 w-5" />
              <div className="text-left">
                <div className="font-semibold">Chauffeur App</div>
                <div className="text-xs text-muted-foreground">Voor chauffeurs om ritten te registreren</div>
              </div>
            </Button>

            <Button 
              onClick={() => handleActivate('manager')} 
              variant="outline" 
              className="w-full justify-start gap-3 h-auto py-4"
            >
              <Users className="h-5 w-5" />
              <div className="text-left">
                <div className="font-semibold">Manager Dashboard</div>
                <div className="text-xs text-muted-foreground">Voor bedrijfsbeheer en administratie</div>
              </div>
            </Button>

            <Button 
              onClick={() => handleActivate('admin')} 
              variant="outline" 
              className="w-full justify-start gap-3 h-auto py-4"
            >
              <Shield className="h-5 w-5" />
              <div className="text-left">
                <div className="font-semibold">Admin Dashboard</div>
                <div className="text-xs text-muted-foreground">Voor platformbeheerders</div>
              </div>
            </Button>

            <div className="pt-2">
              <Button onClick={handleGoToMain} variant="ghost" className="w-full">
                Ga naar hoofdpagina
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <CardTitle className="text-2xl">Apparaat Resetten</CardTitle>
          <CardDescription>
            Wil je de app-configuratie van dit apparaat resetten?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Smartphone className="h-5 w-5 text-muted-foreground" />
              <div>
                <div className="text-sm text-muted-foreground">Huidige configuratie:</div>
                <div className="font-semibold">{getAppTypeName(currentAppType)}</div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Button onClick={handleReset} variant="destructive" className="w-full">
              Reset Apparaat
            </Button>
            <Button onClick={() => navigate('/')} variant="outline" className="w-full">
              Annuleren
            </Button>
          </div>

          <p className="text-xs text-center text-muted-foreground">
            Na het resetten kun je een andere app kiezen voor dit apparaat.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetDevicePage;
