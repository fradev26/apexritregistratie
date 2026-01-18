import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DriverConfig } from '@/types/driver';
import { Truck, User, Building2, CreditCard } from 'lucide-react';
import apexLogo from '@/assets/apex-logo.png';

interface LoginScreenProps {
  onLogin: (config: DriverConfig) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [chauffeurNaam, setChauffeurNaam] = useState('');
  const [bestuurderspasnummer, setBestuurderspasnummer] = useState('');
  const [nummerplaat, setNummerplaat] = useState('');
  const [kboNummer, setKboNummer] = useState('');
  const [bedrijfsnaam, setBedrijfsnaam] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!chauffeurNaam || !bestuurderspasnummer || !nummerplaat || !kboNummer || !bedrijfsnaam) {
      setError('Vul alle velden in');
      return;
    }

    onLogin({
      chauffeurNaam,
      bestuurderspasnummer,
      nummerplaat: nummerplaat.toUpperCase(),
      kboNummer,
      bedrijfsnaam,
      // Legacy login doesn't have database IDs
      driverId: '',
      vehicleId: '',
      companyId: '',
      hasVehicleAssignment: true, // Assume true for legacy login
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 safe-area-top safe-area-bottom">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <img src={apexLogo} alt="APEX Tracker" className="h-16 w-16 mx-auto mb-4" />
          <h1 className="text-4xl font-bold tracking-tight text-primary">APEX Tracker</h1>
          <p className="text-muted-foreground mt-1">Chauffeur Login</p>
        </div>

        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Inloggen</CardTitle>
            <CardDescription>Voer uw gegevens in om te starten</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="chauffeurNaam" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Naam chauffeur
                </Label>
                <Input
                  id="chauffeurNaam"
                  value={chauffeurNaam}
                  onChange={(e) => setChauffeurNaam(e.target.value)}
                  placeholder="Jan Janssen"
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bestuurderspasnummer" className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Bestuurderspasnummer
                </Label>
                <Input
                  id="bestuurderspasnummer"
                  value={bestuurderspasnummer}
                  onChange={(e) => setBestuurderspasnummer(e.target.value)}
                  placeholder="12345678"
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nummerplaat" className="flex items-center gap-2">
                  <Truck className="h-4 w-4" />
                  Nummerplaat voertuig
                </Label>
                <Input
                  id="nummerplaat"
                  value={nummerplaat}
                  onChange={(e) => setNummerplaat(e.target.value)}
                  placeholder="1-ABC-123"
                  className="h-12 uppercase"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="kboNummer" className="flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  KBO-nummer
                </Label>
                <Input
                  id="kboNummer"
                  value={kboNummer}
                  onChange={(e) => setKboNummer(e.target.value)}
                  placeholder="0123456789"
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bedrijfsnaam">Bedrijfsnaam</Label>
                <Input
                  id="bedrijfsnaam"
                  value={bedrijfsnaam}
                  onChange={(e) => setBedrijfsnaam(e.target.value)}
                  placeholder="Taxi Bedrijf BV"
                  className="h-12"
                />
              </div>

              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}

              <Button type="submit" className="w-full h-12 text-base font-semibold">
                Inloggen
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
