import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Smartphone, Plus } from 'lucide-react';

const ActivateManagerPage = () => {
  const [isActivated, setIsActivated] = useState(false);

  useEffect(() => {
    // Activeer dit apparaat als manager app
    localStorage.setItem('apex_app_type', 'manager');
    setIsActivated(true);
  }, []);

  const handleOpenApp = () => {
    // Force full page reload zodat SubdomainRouter localStorage opnieuw leest
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
            {isActivated ? (
              <CheckCircle className="h-8 w-8 text-primary" />
            ) : (
              <Smartphone className="h-8 w-8 text-primary" />
            )}
          </div>
          <CardTitle className="text-2xl">
            {isActivated ? 'Apparaat Geactiveerd!' : 'Bezig met activeren...'}
          </CardTitle>
          <CardDescription>
            Dit apparaat is nu geconfigureerd als Manager Dashboard
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isActivated && (
            <>
              <div className="bg-muted rounded-lg p-4 space-y-3">
                <h3 className="font-semibold flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Installeer als App
                </h3>
                <div className="text-sm text-muted-foreground space-y-2">
                  <p><strong>iPhone/iPad:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Tik op het deel-icoon (vierkant met pijl omhoog)</li>
                    <li>Scroll naar beneden en tik op "Zet op beginscherm"</li>
                    <li>Tik op "Voeg toe"</li>
                  </ol>
                  <p className="mt-3"><strong>Android:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Tik op het menu-icoon (drie puntjes)</li>
                    <li>Tik op "Toevoegen aan startscherm"</li>
                  </ol>
                </div>
              </div>

              <Button onClick={handleOpenApp} className="w-full" size="lg">
                Open Manager Dashboard
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Na installatie opent de app altijd als Manager Dashboard, ook vanaf het beginscherm.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ActivateManagerPage;
