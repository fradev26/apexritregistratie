import { useQuery } from '@tanstack/react-query';
import { format, addDays, isPast, isBefore } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  AlertTriangle, 
  FileWarning, 
  Plug, 
  Clock,
  Building2,
  Car,
  Users,
  CheckCircle
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';

interface ExpiringDocument {
  id: string;
  document_type: string;
  expiry_date: string;
  entity_type: 'company' | 'vehicle' | 'driver';
  entity_name: string;
  company_name: string;
}

interface InactiveCompany {
  id: string;
  name: string;
  kbo_number: string;
  last_ride: string | null;
  days_inactive: number;
}

export function ComplianceTab() {
  // Fetch expiring documents
  const { data: expiringDocs = [], isLoading: docsLoading } = useQuery({
    queryKey: ['admin-expiring-docs'],
    queryFn: async (): Promise<ExpiringDocument[]> => {
      const thirtyDaysFromNow = addDays(new Date(), 30).toISOString().split('T')[0];
      
      // Company documents
      const { data: companyDocs } = await supabase
        .from('company_documents')
        .select('id, document_type, expiry_date, company_id, companies(name)')
        .lte('expiry_date', thirtyDaysFromNow)
        .not('expiry_date', 'is', null);

      // Vehicle documents
      const { data: vehicleDocs } = await supabase
        .from('vehicle_documents')
        .select('id, document_type, expiry_date, vehicle_id, vehicles(nummerplaat, company_id, companies(name))')
        .lte('expiry_date', thirtyDaysFromNow)
        .not('expiry_date', 'is', null);

      // Driver documents
      const { data: driverDocs } = await supabase
        .from('driver_documents')
        .select('id, document_type, expiry_date, driver_id, drivers(name, company_id, companies(name))')
        .lte('expiry_date', thirtyDaysFromNow)
        .not('expiry_date', 'is', null);

      const docs: ExpiringDocument[] = [];

      (companyDocs || []).forEach((doc: any) => {
        docs.push({
          id: doc.id,
          document_type: doc.document_type,
          expiry_date: doc.expiry_date,
          entity_type: 'company',
          entity_name: doc.companies?.name || 'Onbekend',
          company_name: doc.companies?.name || 'Onbekend',
        });
      });

      (vehicleDocs || []).forEach((doc: any) => {
        docs.push({
          id: doc.id,
          document_type: doc.document_type,
          expiry_date: doc.expiry_date,
          entity_type: 'vehicle',
          entity_name: doc.vehicles?.nummerplaat || 'Onbekend',
          company_name: doc.vehicles?.companies?.name || 'Onbekend',
        });
      });

      (driverDocs || []).forEach((doc: any) => {
        docs.push({
          id: doc.id,
          document_type: doc.document_type,
          expiry_date: doc.expiry_date,
          entity_type: 'driver',
          entity_name: doc.drivers?.name || 'Onbekend',
          company_name: doc.drivers?.companies?.name || 'Onbekend',
        });
      });

      // Sort by expiry date
      return docs.sort((a, b) => new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime());
    },
  });

  // Fetch inactive companies
  const { data: inactiveCompanies = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['admin-inactive-companies'],
    queryFn: async (): Promise<InactiveCompany[]> => {
      const { data: companies } = await supabase
        .from('companies')
        .select('id, name, kbo_number, created_at');

      if (!companies) return [];

      const results: InactiveCompany[] = [];

      for (const company of companies) {
        const { data: lastRide } = await supabase
          .from('rides')
          .select('created_at')
          .eq('company_id', company.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const lastActivity = lastRide?.created_at || company.created_at;
        const daysInactive = Math.floor(
          (new Date().getTime() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24)
        );

        if (daysInactive >= 7) {
          results.push({
            id: company.id,
            name: company.name,
            kbo_number: company.kbo_number,
            last_ride: lastRide?.created_at || null,
            days_inactive: daysInactive,
          });
        }
      }

      return results.sort((a, b) => b.days_inactive - a.days_inactive);
    },
  });

  // Fetch API connection issues
  const { data: apiIssues = [], isLoading: apiLoading } = useQuery({
    queryKey: ['admin-api-issues'],
    queryFn: async () => {
      const { data: credentials } = await supabase
        .from('company_api_credentials')
        .select('id, company_id, provider, is_active, companies(name)')
        .eq('is_active', false);

      return credentials || [];
    },
  });

  const isLoading = docsLoading || companiesLoading || apiLoading;

  const getDocTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      exploitatievergunning: 'Exploitatievergunning',
      keuringsbewijs: 'Keuringsbewijs',
      papieren_wagen: 'Papieren Wagen',
      passport_id: 'Paspoort/ID',
      rijbewijs: 'Rijbewijs',
      bestuurderspas: 'Bestuurderspas',
    };
    return labels[type] || type;
  };

  const getEntityIcon = (type: string) => {
    switch (type) {
      case 'company':
        return <Building2 className="h-4 w-4" />;
      case 'vehicle':
        return <Car className="h-4 w-4" />;
      case 'driver':
        return <Users className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getExpiryBadge = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const now = new Date();
    
    if (isPast(expiry)) {
      return <Badge variant="destructive">Verlopen</Badge>;
    } else if (isBefore(expiry, addDays(now, 7))) {
      return <Badge className="bg-red-500/10 text-red-500">Verloopt binnen 7 dagen</Badge>;
    } else {
      return <Badge className="bg-yellow-500/10 text-yellow-500">Verloopt binnen 30 dagen</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-[400px]" />
      </div>
    );
  }

  const expiredDocs = expiringDocs.filter(d => isPast(new Date(d.expiry_date)));
  const soonExpiringDocs = expiringDocs.filter(d => !isPast(new Date(d.expiry_date)));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Compliance Monitor</h2>
        <p className="text-muted-foreground">Overzicht van compliance issues en waarschuwingen</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className={expiredDocs.length > 0 ? 'border-red-500/50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${expiredDocs.length > 0 ? 'bg-red-500/10' : 'bg-muted'}`}>
                <FileWarning className={`h-5 w-5 ${expiredDocs.length > 0 ? 'text-red-500' : 'text-muted-foreground'}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{expiredDocs.length}</p>
                <p className="text-sm text-muted-foreground">Verlopen documenten</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={soonExpiringDocs.length > 0 ? 'border-yellow-500/50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${soonExpiringDocs.length > 0 ? 'bg-yellow-500/10' : 'bg-muted'}`}>
                <Clock className={`h-5 w-5 ${soonExpiringDocs.length > 0 ? 'text-yellow-500' : 'text-muted-foreground'}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{soonExpiringDocs.length}</p>
                <p className="text-sm text-muted-foreground">Binnenkort verlopend</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={inactiveCompanies.length > 0 ? 'border-orange-500/50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${inactiveCompanies.length > 0 ? 'bg-orange-500/10' : 'bg-muted'}`}>
                <AlertTriangle className={`h-5 w-5 ${inactiveCompanies.length > 0 ? 'text-orange-500' : 'text-muted-foreground'}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{inactiveCompanies.length}</p>
                <p className="text-sm text-muted-foreground">Inactieve accounts</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Expiring Documents */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileWarning className="h-5 w-5 text-yellow-500" />
            Verlopende Documenten ({expiringDocs.length})
          </CardTitle>
          <CardDescription>Documenten die verlopen binnen 30 dagen</CardDescription>
        </CardHeader>
        <CardContent>
          {expiringDocs.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
              <p className="text-muted-foreground">Geen verlopende documenten</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Document</TableHead>
                  <TableHead>Entiteit</TableHead>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Vervaldatum</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiringDocs.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>{getEntityIcon(doc.entity_type)}</TableCell>
                    <TableCell className="font-medium">{getDocTypeLabel(doc.document_type)}</TableCell>
                    <TableCell>{doc.entity_name}</TableCell>
                    <TableCell>{doc.company_name}</TableCell>
                    <TableCell>
                      {format(new Date(doc.expiry_date), 'dd MMM yyyy', { locale: nl })}
                    </TableCell>
                    <TableCell>{getExpiryBadge(doc.expiry_date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Inactive Companies */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            Inactieve Accounts ({inactiveCompanies.length})
          </CardTitle>
          <CardDescription>Bedrijven zonder recente activiteit (7+ dagen)</CardDescription>
        </CardHeader>
        <CardContent>
          {inactiveCompanies.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
              <p className="text-muted-foreground">Alle accounts zijn actief</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>KBO</TableHead>
                  <TableHead>Laatste rit</TableHead>
                  <TableHead>Dagen inactief</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inactiveCompanies.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell className="font-medium">{company.name}</TableCell>
                    <TableCell className="font-mono text-sm">{company.kbo_number}</TableCell>
                    <TableCell>
                      {company.last_ride 
                        ? format(new Date(company.last_ride), 'dd MMM yyyy', { locale: nl })
                        : 'Geen ritten'
                      }
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={company.days_inactive > 30 ? 'destructive' : 'outline'}
                        className={company.days_inactive > 14 ? 'bg-orange-500/10 text-orange-500' : ''}
                      >
                        {company.days_inactive} dagen
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* API Issues */}
      {apiIssues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plug className="h-5 w-5 text-red-500" />
              API Problemen ({apiIssues.length})
            </CardTitle>
            <CardDescription>Inactieve API koppelingen</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiIssues.map((issue: any) => (
                  <TableRow key={issue.id}>
                    <TableCell className="font-medium">{issue.companies?.name}</TableCell>
                    <TableCell className="capitalize">{issue.provider}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">Inactief</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
