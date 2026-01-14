import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  Building2, 
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  Plug,
  Car,
  Users,
  Route
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';

interface Company {
  id: string;
  name: string;
  kbo_number: string;
  btw_number: string | null;
  contact_email: string;
  contact_phone: string | null;
  status: string;
  onboarding_step: number | null;
  onboarding_completed_at: string | null;
  selected_plan_id: string | null;
  created_at: string;
  vehicles_count?: number;
  drivers_count?: number;
  rides_count?: number;
  has_api?: boolean;
}

export function CompaniesTab() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['admin-companies'],
    queryFn: async (): Promise<Company[]> => {
      // Fetch companies with related counts
      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('*')
        .order('created_at', { ascending: false });

      if (companiesError) throw companiesError;

      // Get counts for each company
      const companiesWithCounts = await Promise.all(
        (companiesData || []).map(async (company) => {
          const [vehicles, drivers, rides, api] = await Promise.all([
            supabase.from('vehicles').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('drivers').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('rides').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('company_api_credentials').select('id').eq('company_id', company.id).eq('is_active', true).eq('provider', 'chiron').maybeSingle(),
          ]);

          return {
            ...company,
            vehicles_count: vehicles.count || 0,
            drivers_count: drivers.count || 0,
            rides_count: rides.count || 0,
            has_api: !!api.data,
          };
        })
      );

      return companiesWithCounts;
    },
  });

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    company.kbo_number.includes(searchQuery) ||
    company.contact_email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" /> Actief</Badge>;
      case 'draft':
        return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" /> Draft</Badge>;
      case 'suspended':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Geschorst</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getOnboardingProgress = (company: Company) => {
    if (company.onboarding_completed_at) return 100;
    // Assuming 6 onboarding steps
    return Math.round(((company.onboarding_step || 1) / 6) * 100);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-[400px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Bedrijven Overzicht</h2>
        <p className="text-muted-foreground">Beheer alle geregistreerde bedrijven</p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Zoek op naam, KBO of email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Totaal</p>
            <p className="text-2xl font-bold">{companies.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Actief</p>
            <p className="text-2xl font-bold">{companies.filter(c => c.status === 'active').length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Met API</p>
            <p className="text-2xl font-bold">{companies.filter(c => c.has_api).length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Onboarding voltooid</p>
            <p className="text-2xl font-bold">{companies.filter(c => c.onboarding_completed_at).length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Companies Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Bedrijven ({filteredCompanies.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bedrijf</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Onboarding</TableHead>
                <TableHead>API</TableHead>
                <TableHead className="text-center">Voertuigen</TableHead>
                <TableHead className="text-center">Chauffeurs</TableHead>
                <TableHead className="text-center">Ritten</TableHead>
                <TableHead className="text-right">Acties</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCompanies.map((company) => (
                <TableRow key={company.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{company.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{company.kbo_number}</p>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(company.status)}</TableCell>
                  <TableCell>
                    <div className="w-24">
                      <Progress value={getOnboardingProgress(company)} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-1">
                        {company.onboarding_completed_at ? 'Voltooid' : `Stap ${company.onboarding_step || 1}/6`}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {company.has_api ? (
                      <Plug className="h-4 w-4 text-green-500" />
                    ) : (
                      <Plug className="h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Car className="h-3 w-3 text-muted-foreground" />
                      {company.vehicles_count}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Users className="h-3 w-3 text-muted-foreground" />
                      {company.drivers_count}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Route className="h-3 w-3 text-muted-foreground" />
                      {company.rides_count}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        setSelectedCompany(company);
                        setShowDetailsDialog(true);
                      }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Bedrijf Details</DialogTitle>
          </DialogHeader>
          {selectedCompany && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Bedrijfsnaam</p>
                  <p className="font-medium">{selectedCompany.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  {getStatusBadge(selectedCompany.status)}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">KBO Nummer</p>
                  <p className="font-mono">{selectedCompany.kbo_number}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">BTW Nummer</p>
                  <p className="font-mono">{selectedCompany.btw_number || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p>{selectedCompany.contact_email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Telefoon</p>
                  <p>{selectedCompany.contact_phone || '-'}</p>
                </div>
              </div>

              {/* Onboarding Progress */}
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-2">Onboarding Voortgang</p>
                <Progress value={getOnboardingProgress(selectedCompany)} className="h-3" />
                <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                  <span>Stap {selectedCompany.onboarding_step || 1} van 6</span>
                  <span>{getOnboardingProgress(selectedCompany)}%</span>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-4 gap-4 border-t pt-4">
                <div className="text-center">
                  <Car className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
                  <p className="text-xl font-bold">{selectedCompany.vehicles_count}</p>
                  <p className="text-xs text-muted-foreground">Voertuigen</p>
                </div>
                <div className="text-center">
                  <Users className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
                  <p className="text-xl font-bold">{selectedCompany.drivers_count}</p>
                  <p className="text-xs text-muted-foreground">Chauffeurs</p>
                </div>
                <div className="text-center">
                  <Route className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
                  <p className="text-xl font-bold">{selectedCompany.rides_count}</p>
                  <p className="text-xs text-muted-foreground">Ritten</p>
                </div>
                <div className="text-center">
                  <Plug className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
                  <p className="text-xl font-bold">{selectedCompany.has_api ? 'Ja' : 'Nee'}</p>
                  <p className="text-xs text-muted-foreground">API Actief</p>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4 border-t pt-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Aangemaakt</p>
                  <p>{format(new Date(selectedCompany.created_at), 'dd MMMM yyyy HH:mm', { locale: nl })}</p>
                </div>
                {selectedCompany.onboarding_completed_at && (
                  <div>
                    <p className="text-muted-foreground">Onboarding voltooid</p>
                    <p>{format(new Date(selectedCompany.onboarding_completed_at), 'dd MMMM yyyy HH:mm', { locale: nl })}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
