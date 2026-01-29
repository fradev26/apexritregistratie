import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  Route,
  Trash2,
  AlertTriangle,
  PlayCircle
} from 'lucide-react';
import { ChironTestPhaseSection } from './ChironTestPhaseSection';
import { AdminCompanyOnboardingView } from '../AdminCompanyOnboardingView';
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
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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
  const [showOnboardingView, setShowOnboardingView] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [showFirstConfirm, setShowFirstConfirm] = useState(false);
  const [showSecondConfirm, setShowSecondConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const queryClient = useQueryClient();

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
    // 4 onboarding steps: Company, Subscription, Fleet, API
    return Math.round(((company.onboarding_step || 1) / 4) * 100);
  };

  const deleteCompanyMutation = useMutation({
    mutationFn: async (companyId: string) => {
      // Delete in order: rides -> assignments -> driver_documents -> drivers -> 
      // vehicle_documents -> vehicles -> company_documents -> company_api_credentials -> company
      const { error: ridesError } = await supabase
        .from('rides')
        .delete()
        .eq('company_id', companyId);
      if (ridesError) throw new Error(`Fout bij verwijderen ritten: ${ridesError.message}`);

      // Get driver IDs to delete their documents
      const { data: drivers } = await supabase
        .from('drivers')
        .select('id')
        .eq('company_id', companyId);
      
      if (drivers && drivers.length > 0) {
        const driverIds = drivers.map(d => d.id);
        
        // Delete assignments
        const { error: assignmentsError } = await supabase
          .from('assignments')
          .delete()
          .in('driver_id', driverIds);
        if (assignmentsError) throw new Error(`Fout bij verwijderen toewijzingen: ${assignmentsError.message}`);

        // Delete driver documents
        const { error: driverDocsError } = await supabase
          .from('driver_documents')
          .delete()
          .in('driver_id', driverIds);
        if (driverDocsError) throw new Error(`Fout bij verwijderen chauffeur documenten: ${driverDocsError.message}`);
      }

      // Delete drivers
      const { error: driversError } = await supabase
        .from('drivers')
        .delete()
        .eq('company_id', companyId);
      if (driversError) throw new Error(`Fout bij verwijderen chauffeurs: ${driversError.message}`);

      // Get vehicle IDs to delete their documents
      const { data: vehicles } = await supabase
        .from('vehicles')
        .select('id')
        .eq('company_id', companyId);
      
      if (vehicles && vehicles.length > 0) {
        const vehicleIds = vehicles.map(v => v.id);
        
        // Delete vehicle documents
        const { error: vehicleDocsError } = await supabase
          .from('vehicle_documents')
          .delete()
          .in('vehicle_id', vehicleIds);
        if (vehicleDocsError) throw new Error(`Fout bij verwijderen voertuig documenten: ${vehicleDocsError.message}`);
      }

      // Delete vehicles
      const { error: vehiclesError } = await supabase
        .from('vehicles')
        .delete()
        .eq('company_id', companyId);
      if (vehiclesError) throw new Error(`Fout bij verwijderen voertuigen: ${vehiclesError.message}`);

      // Delete company documents
      const { error: companyDocsError } = await supabase
        .from('company_documents')
        .delete()
        .eq('company_id', companyId);
      if (companyDocsError) throw new Error(`Fout bij verwijderen bedrijfsdocumenten: ${companyDocsError.message}`);

      // Delete API credentials
      const { error: apiError } = await supabase
        .from('company_api_credentials')
        .delete()
        .eq('company_id', companyId);
      if (apiError) throw new Error(`Fout bij verwijderen API credentials: ${apiError.message}`);

      // Delete user_roles for this company
      const { error: rolesError } = await supabase
        .from('user_roles')
        .delete()
        .eq('company_id', companyId);
      if (rolesError) throw new Error(`Fout bij verwijderen gebruikersrollen: ${rolesError.message}`);

      // Finally, delete the company
      const { error: companyError } = await supabase
        .from('companies')
        .delete()
        .eq('id', companyId);
      if (companyError) throw new Error(`Fout bij verwijderen bedrijf: ${companyError.message}`);
    },
    onSuccess: () => {
      toast.success('Bedrijf en alle gerelateerde gegevens succesvol verwijderd');
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      setShowSecondConfirm(false);
      setCompanyToDelete(null);
      setDeleteConfirmText('');
      setShowDetailsDialog(false);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleDeleteClick = (company: Company) => {
    setCompanyToDelete(company);
    setShowFirstConfirm(true);
  };

  const handleFirstConfirm = () => {
    setShowFirstConfirm(false);
    setShowSecondConfirm(true);
  };

  const handleSecondConfirm = () => {
    if (companyToDelete && deleteConfirmText === companyToDelete.name) {
      deleteCompanyMutation.mutate(companyToDelete.id);
    }
  };

  const handleCancelDelete = () => {
    setShowFirstConfirm(false);
    setShowSecondConfirm(false);
    setCompanyToDelete(null);
    setDeleteConfirmText('');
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
                        {company.onboarding_completed_at ? 'Voltooid' : `Stap ${company.onboarding_step || 1}/4`}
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
                    <div className="flex items-center justify-end gap-2">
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
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteClick(company)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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

              {/* Chiron Test Phase Section */}
              <ChironTestPhaseSection 
                companyId={selectedCompany.id} 
                companyName={selectedCompany.name}
              />

              {/* Actions */}
              <div className="border-t pt-4 space-y-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setShowDetailsDialog(false);
                    setShowOnboardingView(true);
                  }}
                >
                  <PlayCircle className="h-4 w-4 mr-2" />
                  Bekijk Onboarding
                </Button>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => handleDeleteClick(selectedCompany)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Bedrijf verwijderen
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* First Confirmation Dialog */}
      <AlertDialog open={showFirstConfirm} onOpenChange={setShowFirstConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Bedrijf verwijderen?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Weet je zeker dat je <strong>{companyToDelete?.name}</strong> wilt verwijderen?
              </p>
              <p className="text-destructive font-medium">
                Dit zal OOK alle gerelateerde data permanent verwijderen:
              </p>
              <ul className="list-disc list-inside text-sm space-y-1 ml-2">
                <li>{companyToDelete?.vehicles_count || 0} voertuigen en hun documenten</li>
                <li>{companyToDelete?.drivers_count || 0} chauffeurs en hun documenten</li>
                <li>{companyToDelete?.rides_count || 0} ritten</li>
                <li>API credentials en toewijzingen</li>
                <li>Manager accounts en rollen</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelDelete}>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleFirstConfirm}
            >
              Ja, ga verder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Second Confirmation Dialog - Type company name */}
      <Dialog open={showSecondConfirm} onOpenChange={(open) => !open && handleCancelDelete()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Laatste bevestiging
            </DialogTitle>
            <DialogDescription>
              Om te bevestigen, typ de naam van het bedrijf: <strong>{companyToDelete?.name}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Typ bedrijfsnaam ter bevestiging"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="border-destructive/50 focus-visible:ring-destructive"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCancelDelete}>
              Annuleren
            </Button>
            <Button
              variant="destructive"
              disabled={deleteConfirmText !== companyToDelete?.name || deleteCompanyMutation.isPending}
              onClick={handleSecondConfirm}
            >
              {deleteCompanyMutation.isPending ? 'Verwijderen...' : 'Permanent verwijderen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Company Onboarding View */}
      {selectedCompany && (
        <AdminCompanyOnboardingView
          company={selectedCompany}
          open={showOnboardingView}
          onClose={() => setShowOnboardingView(false)}
        />
      )}
    </div>
  );
}
