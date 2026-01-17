import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Smartphone, Plus, Download } from 'lucide-react';

const ActivateManagerPage = () => {
  const [manifestInjected, setManifestInjected] = useState(false);

  useEffect(() => {
    // Injecteer manager manifest voor PWA installatie
    const existingManifest = document.querySelector('link[rel="manifest"]');
    if (existingManifest) {
      existingManifest.remove();
    }
    
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/manifest-manager.json';
    document.head.appendChild(link);
    
    // Sla ook op in localStorage als backup
    localStorage.setItem('apex_app_type', 'manager');
    setManifestInjected(true);
    
    return () => {
      // Cleanup niet nodig - manifest moet blijven voor installatie
    };
  }, []);

  const handleOpenApp = () => {
    // Navigate met app parameter zodat de router het herkent
    window.location.href = '/?app=manager';
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
            {manifestInjected ? (
              <CheckCircle className="h-8 w-8 text-primary" />
            ) : (
              <Smartphone className="h-8 w-8 text-primary" />
            )}
          </div>
          <CardTitle className="text-2xl">
            {manifestInjected ? 'Klaar voor Installatie!' : 'Bezig met voorbereiden...'}
          </CardTitle>
          <CardDescription>
            Installeer het APEX Manager Dashboard op dit apparaat
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {manifestInjected && (
            <>
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold flex items-center gap-2 text-primary">
                  <Download className="h-4 w-4" />
                  Installeer Nu als App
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
                    <li>Tik op "Toevoegen aan startscherm" of "App installeren"</li>
                  </ol>
                </div>
              </div>

              <div className="bg-muted rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Belangrijk
                </h4>
                <p className="text-xs text-muted-foreground">
                  Installeer de app <strong>vanaf deze pagina</strong>. De app opent dan altijd direct als Manager Dashboard, 
                  ook vanaf je beginscherm.
                </p>
              </div>

              <Button onClick={handleOpenApp} className="w-full" size="lg">
                Of open direct in browser
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Als je al een APEX app hebt geïnstalleerd, verwijder deze eerst en installeer opnieuw vanaf deze pagina.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ActivateManagerPage;