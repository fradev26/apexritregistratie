import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { Car, Building2 } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-xl space-y-8">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-primary mb-2">APEX</h1>
          <p className="text-xl text-muted-foreground">Taxi Management Platform</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card 
            className="cursor-pointer hover:border-primary transition-colors"
            onClick={() => navigate('/driver')}
          >
            <CardHeader className="text-center pb-2">
              <Car className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>Driver App</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Start en stop ritten, registreer automatisch bij Chiron
              </p>
              <Button className="w-full">
                Naar Driver App
              </Button>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer hover:border-primary transition-colors"
            onClick={() => navigate('/manager')}
          >
            <CardHeader className="text-center pb-2">
              <Building2 className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>Manager Dashboard</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Beheer bedrijf, personeel, voertuigen en ritten
              </p>
              <Button variant="outline" className="w-full">
                Naar Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
