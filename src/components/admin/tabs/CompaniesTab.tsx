import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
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
  PlayCircle,
  ExternalLink,
  Key,
  StickyNote,
  Filter,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Euro,
  Plus
} from 'lucide-react';
import { ChironTestPhaseSection } from './ChironTestPhaseSection';
import { GrantSubscriptionDialog } from '../dialogs/GrantSubscriptionDialog';
import { AdminFullOnboardingDialog } from '../dialogs/AdminFullOnboardingDialog';
import { AdminCompanyOnboardingView } from '../AdminCompanyOnboardingView';
import { ApiHelpRequestsSection } from './ApiHelpRequestsSection';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { computeTotalMrr, formatCompanyMrr } from '@/lib/mrr';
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
  admin_verification_status: string | null;
  admin_notes: string | null;
  vehicles_count: number;
  drivers_count: number;
  rides_count: number;
  api_status: 'full' | 'partial' | 'none';
  is_internal: boolean;
  is_demo: boolean;
  has_active_subscription: boolean;
  billing_plan_name: string | null;
  billing_vehicle_count: number | null;
  billing_mrr: number | null;

  billing_cycle: string | null;
  billing_price_per_unit: number | null;
  billing_activated_at: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  /** Sprint 4 — canonieke billing-state (single source of truth). */
  lifecycle_state: string | null;
  cancel_at_period_end: boolean | null;
  current_period_end: string | null;
  last_stripe_sync_at: string | null;
  subscription_source: string | null;
  manual_status: string | null;
}

const fmtEur = (v: number) =>
  new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);
const fmtEur2 = (v: number) =>
  new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(v);

function computeApiStatus(
  cred: { environment: string | null; test_phase_completed_at: string | null } | null | undefined,
  ridesCount: number
): 'full' | 'partial' | 'none' {
  if (!cred) return 'none';
  if (cred.environment === 'production' && cred.test_phase_completed_at && ridesCount > 0) return 'full';
  return 'partial';
}

type VerificationFilter = 'all' | 'pending' | 'verified' | 'flagged' | 'recent';

export function CompaniesTab() {
  const [searchQuery, setSearchQuery] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showOnboardingView, setShowOnboardingView] = useState(false);
  const [showNotesDialog, setShowNotesDialog] = useState(false);
  const [notesCompanyId, setNotesCompanyId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [showFirstConfirm, setShowFirstConfirm] = useState(false);
  const [showSecondConfirm, setShowSecondConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [mrrSortDir, setMrrSortDir] = useState<'none' | 'desc' | 'asc'>('none');
  const [grantDialogOpen, setGrantDialogOpen] = useState(false);
  const [fullOnboardingOpen, setFullOnboardingOpen] = useState(false);
  const [grantPresetCompanyId, setGrantPresetCompanyId] = useState<string | undefined>(undefined);

  const queryClient = useQueryClient();

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['admin-companies'],
    queryFn: async (): Promise<Company[]> => {
      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('id,name,kbo_number,btw_number,contact_email,contact_phone,status,onboarding_step,onboarding_completed_at,selected_plan_id,created_at,admin_verification_status,admin_notes,is_internal,is_demo,billing_plan_name,billing_vehicle_count,billing_mrr,billing_cycle,billing_price_per_unit,billing_activated_at,stripe_subscription_id,subscription_status,lifecycle_state,cancel_at_period_end,current_period_end,last_stripe_sync_at,subscription_source,manual_status')
        .order('created_at', { ascending: false });

      if (companiesError) throw companiesError;

      // Fetch all active subscriptions in one go (source of truth for MRR)
      const { data: subsData } = await supabase
        .from('subscriptions')
        .select('company_id, vehicle_count, billing_cycle, plan_id, pricing_plans:plan_id(name, price_per_vehicle)')
        .eq('status', 'active');

      const subsByCompany = new Map<string, {
        vehicle_count: number;
        billing_cycle: string;
        plan_name: string | null;
        price_per_vehicle: number;
        mrr: number;
      }>();
      for (const s of (subsData ?? []) as Array<{
        company_id: string;
        vehicle_count: number;
        billing_cycle: string;
        pricing_plans: { name: string | null; price_per_vehicle: number | string } | null;
      }>) {
        const price = Number(s.pricing_plans?.price_per_vehicle ?? 0);
        const base = price * s.vehicle_count;
        const mrr = s.billing_cycle === 'yearly' ? base * 0.9 : base;
        subsByCompany.set(s.company_id, {
          vehicle_count: s.vehicle_count,
          billing_cycle: s.billing_cycle,
          plan_name: s.pricing_plans?.name ?? null,
          price_per_vehicle: price,
          mrr,
        });
      }

      const companiesWithCounts = await Promise.all(
        (companiesData || []).map(async (company) => {
          const [vehicles, drivers, rides, api] = await Promise.all([
            supabase.from('vehicles').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('drivers').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('rides').select('id', { count: 'exact', head: true }).eq('company_id', company.id),
            supabase.from('company_api_credentials').select('id, environment, test_phase_completed_at').eq('company_id', company.id).eq('is_active', true).eq('provider', 'chiron'),
          ]);

          const ridesCount = rides.count || 0;
          const apiRows = (api.data || []) as Array<{ id: string; environment: string | null; test_phase_completed_at: string | null }>;
          const apiRow = apiRows.find(r => r.environment === 'production') ?? apiRows[0] ?? null;

          const sub = subsByCompany.get(company.id);
          const hasActiveSub = !!sub;

          return {
            id: company.id,
            name: company.name,
            kbo_number: company.kbo_number,
            btw_number: company.btw_number,
            contact_email: company.contact_email,
            contact_phone: company.contact_phone,
            status: company.status,
            onboarding_step: company.onboarding_step,
            onboarding_completed_at: company.onboarding_completed_at,
            selected_plan_id: company.selected_plan_id,
            created_at: company.created_at,
            admin_verification_status: company.admin_verification_status,
            admin_notes: company.admin_notes,
            is_internal: company.is_internal ?? false,
            is_demo: company.is_demo ?? false,
            vehicles_count: vehicles.count || 0,
            drivers_count: drivers.count || 0,
            rides_count: ridesCount,
            api_status: computeApiStatus(apiRow, ridesCount),
            has_active_subscription: hasActiveSub,
            billing_plan_name: sub?.plan_name ?? company.billing_plan_name ?? null,
            billing_vehicle_count: sub?.vehicle_count ?? company.billing_vehicle_count ?? null,
            billing_mrr: hasActiveSub ? sub!.mrr : null,
            billing_cycle: sub?.billing_cycle ?? company.billing_cycle ?? null,
            billing_price_per_unit: sub?.price_per_vehicle ?? (company.billing_price_per_unit !== null && company.billing_price_per_unit !== undefined ? Number(company.billing_price_per_unit) : null),
            billing_activated_at: company.billing_activated_at ?? null,
            stripe_subscription_id: company.stripe_subscription_id ?? null,
            subscription_status: company.subscription_status ?? null,
            lifecycle_state: (company as { lifecycle_state?: string | null }).lifecycle_state ?? null,
            cancel_at_period_end: company.cancel_at_period_end ?? null,
            current_period_end: company.current_period_end ?? null,
            last_stripe_sync_at: company.last_stripe_sync_at ?? null,
            subscription_source: company.subscription_source ?? null,
            manual_status: company.manual_status ?? null,
          };
        })
      );

      return companiesWithCounts;
    },
  });


  // Filters
  const thirtyDaysAgo = subDays(new Date(), 30);

  const filteredCompanies = companies
    .filter(c =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.kbo_number.includes(searchQuery) ||
      c.contact_email.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter(c => {
      switch (verificationFilter) {
        case 'pending': return !c.admin_verification_status || c.admin_verification_status === 'pending';
        case 'verified': return c.admin_verification_status === 'verified';
        case 'flagged': return c.admin_verification_status === 'flagged';
        case 'recent': return new Date(c.created_at) >= thirtyDaysAgo;
        default: return true;
      }
    });

  const sortedCompanies = mrrSortDir === 'none'
    ? filteredCompanies
    : [...filteredCompanies].sort((a, b) => {
        const av = a.billing_mrr;
        const bv = b.billing_mrr;
        // nulls always at the bottom
        if (av === null && bv === null) return 0;
        if (av === null) return 1;
        if (bv === null) return -1;
        return mrrSortDir === 'desc' ? bv - av : av - bv;
      });

  const totalMrr = computeTotalMrr(companies);

  // Stats
  const newCount = companies.filter(c => new Date(c.created_at) >= thirtyDaysAgo && (!c.admin_verification_status || c.admin_verification_status === 'pending')).length;
  const flaggedCount = companies.filter(c => c.admin_verification_status === 'flagged').length;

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

  const getVerificationBadge = (status: string | null) => {
    switch (status) {
      case 'verified':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" /> Geverifieerd</Badge>;
      case 'flagged':
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20"><AlertTriangle className="h-3 w-3 mr-1" /> Probleem</Badge>;
      default:
        return <Badge variant="outline" className="text-yellow-600 border-yellow-500/50"><Clock className="h-3 w-3 mr-1" /> Nieuw</Badge>;
    }
  };

  const getOnboardingProgress = (company: Company) => {
    if (company.onboarding_completed_at) return 100;
    return Math.round(((company.onboarding_step || 1) / 4) * 100);
  };

  // Verification status mutation
  const updateVerification = useMutation({
    mutationFn: async ({ companyId, status, notes: adminNotes }: { companyId: string; status?: string; notes?: string }) => {
      const { error } = await (supabase.rpc as any)('admin_update_company_verification', {
        p_company_id: companyId,
        p_status: status ?? null,
        p_notes: adminNotes ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      toast.success('Bedrijf bijgewerkt');
    },
    onError: (error) => {
      console.error('Error updating company:', error);
      toast.error('Fout bij bijwerken bedrijf');
    },
  });

  // Subscription admin actions
  const [subActionDialog, setSubActionDialog] = useState<null | { type: 'pause' | 'cancel' | 'resume'; companyId: string }>(null);
  const [subActionReason, setSubActionReason] = useState('');

  const subscriptionAction = useMutation({
    mutationFn: async ({ type, companyId, reason }: { type: 'pause' | 'cancel' | 'resume'; companyId: string; reason?: string }) => {
      if (type === 'pause') {
        const { data, error } = await supabase.rpc('admin_pause_subscription', { _company_id: companyId, _reason: reason || null });
        if (error) throw error;
        if (!(data as any)?.ok) throw new Error((data as any)?.reason || 'pause_failed');
      } else if (type === 'resume') {
        const { data, error } = await supabase.rpc('admin_resume_subscription', { _company_id: companyId });
        if (error) throw error;
        if (!(data as any)?.ok) throw new Error((data as any)?.reason || 'resume_failed');
      } else {
        const { data, error } = await supabase.rpc('admin_cancel_subscription', { _company_id: companyId, _reason: reason || null });
        if (error) throw error;
        if (!(data as any)?.ok) throw new Error((data as any)?.reason || 'cancel_failed');
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      const msg = vars.type === 'pause' ? 'Abonnement gepauzeerd' : vars.type === 'resume' ? 'Abonnement hervat' : 'Abonnement stopgezet';
      toast.success(msg);
      setSubActionDialog(null);
      setSubActionReason('');
      // Also close drawer's stale company snapshot by clearing selection if needed
      if (selectedCompany && vars.companyId === selectedCompany.id) {
        setSelectedCompany({
          ...selectedCompany,
          manual_status: vars.type === 'cancel' ? 'cancelled' : vars.type === 'pause' ? 'paused' : 'active',
          subscription_source: vars.type === 'resume' ? 'manual' : vars.type === 'cancel' ? 'none' : 'none',
          has_active_subscription: vars.type === 'resume',
        });
      }
    },
    onError: (err: Error) => {
      const map: Record<string, string> = {
        no_active_subscription: 'Geen actief abonnement gevonden',
        no_paused_subscription: 'Geen gepauzeerd abonnement gevonden',
        forbidden: 'Geen toegang',
      };
      toast.error(map[err.message] || `Fout: ${err.message}`);
    },
  });

  // Delete mutation
  const deleteCompanyMutation = useMutation({
    mutationFn: async (companyId: string) => {
      const { error: ridesError } = await supabase.from('rides').delete().eq('company_id', companyId);
      if (ridesError) throw new Error(`Fout bij verwijderen ritten: ${ridesError.message}`);

      const { error: chironDataError } = await supabase.rpc('admin_delete_company_chiron_data', { _company_id: companyId });
      if (chironDataError) throw new Error(`Fout bij verwijderen Chiron-gegevens: ${chironDataError.message}`);

      const { data: drivers } = await supabase.from('drivers').select('id').eq('company_id', companyId);
      if (drivers && drivers.length > 0) {
        const driverIds = drivers.map(d => d.id);
        const { error: assignmentsError } = await supabase.from('assignments').delete().in('driver_id', driverIds);
        if (assignmentsError) throw new Error(`Fout bij verwijderen toewijzingen: ${assignmentsError.message}`);
        const { error: driverDocsError } = await supabase.from('driver_documents').delete().in('driver_id', driverIds);
        if (driverDocsError) throw new Error(`Fout bij verwijderen chauffeur documenten: ${driverDocsError.message}`);
      }

      const { error: driversError } = await supabase.from('drivers').delete().eq('company_id', companyId);
      if (driversError) throw new Error(`Fout bij verwijderen chauffeurs: ${driversError.message}`);

      const { data: vehicles } = await supabase.from('vehicles').select('id').eq('company_id', companyId);
      if (vehicles && vehicles.length > 0) {
        const vehicleIds = vehicles.map(v => v.id);
        const { error: vehicleDocsError } = await supabase.from('vehicle_documents').delete().in('vehicle_id', vehicleIds);
        if (vehicleDocsError) throw new Error(`Fout bij verwijderen voertuig documenten: ${vehicleDocsError.message}`);
      }

      const { error: vehiclesError } = await supabase.from('vehicles').delete().eq('company_id', companyId);
      if (vehiclesError) throw new Error(`Fout bij verwijderen voertuigen: ${vehiclesError.message}`);

      const { error: companyDocsError } = await supabase.from('company_documents').delete().eq('company_id', companyId);
      if (companyDocsError) throw new Error(`Fout bij verwijderen bedrijfsdocumenten: ${companyDocsError.message}`);
      // company_api_credentials al verwijderd via admin_delete_company_chiron_data

      const { error: rolesError } = await supabase.from('user_roles').delete().eq('company_id', companyId);
      if (rolesError) throw new Error(`Fout bij verwijderen gebruikersrollen: ${rolesError.message}`);

      const { error: companyError } = await supabase.from('companies').delete().eq('id', companyId);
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

  const openKboSearch = (kboNumber: string) => {
    window.open(
      `https://kbopub.economie.fgov.be/kbopub/zoeknummerform.html?nummer=${kboNumber}`,
      '_blank'
    );
  };

  const handleSaveNotes = async () => {
    if (notesCompanyId) {
      await updateVerification.mutateAsync({ companyId: notesCompanyId, notes });
      setShowNotesDialog(false);
      setNotes('');
      setNotesCompanyId(null);
    }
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
      {/* API hulpverzoeken bovenaan */}
      <ApiHelpRequestsSection
        onOpenCompany={(companyId) => {
          const c = companies.find((x) => x.id === companyId);
          if (c) {
            setSelectedCompany(c);
            setShowOnboardingView(true);
          }
        }}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Bedrijven Overzicht</h2>
          <p className="text-muted-foreground">Beheer alle geregistreerde bedrijven en verificatie</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="default" onClick={() => setFullOnboardingOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Klant volledig onboarden
          </Button>
          <Button variant="outline" onClick={() => { setGrantPresetCompanyId(undefined); setGrantDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Snel abonnement toekennen
          </Button>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Zoek op naam, KBO of email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={verificationFilter} onValueChange={(v) => setVerificationFilter(v as VerificationFilter)}>
            <SelectTrigger className="w-[150px]">
              <Filter className="h-4 w-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle</SelectItem>
              <SelectItem value="recent">Nieuw (30d)</SelectItem>
              <SelectItem value="pending">Te verifiëren</SelectItem>
              <SelectItem value="verified">Geverifieerd</SelectItem>
              <SelectItem value="flagged">Geflagd</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-1">
              <Euro className="h-4 w-4 text-primary" />
              <p className="text-sm text-muted-foreground">Totaal MRR</p>
            </div>
            <p className="text-2xl font-bold text-primary">{fmtEur(totalMrr)}<span className="text-sm font-normal text-muted-foreground">/m</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">API volledig</p>
            <p className="text-2xl font-bold">{companies.filter(c => c.api_status === 'full').length}</p>
            {companies.filter(c => c.api_status === 'partial').length > 0 && (
              <p className="text-xs text-yellow-600 mt-0.5">+{companies.filter(c => c.api_status === 'partial').length} gedeeltelijk</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4 text-yellow-600" />
              <p className="text-sm text-muted-foreground">Nieuw (30d)</p>
            </div>
            <p className="text-2xl font-bold">{newCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <p className="text-sm text-muted-foreground">Geflagd</p>
            </div>
            <p className="text-2xl font-bold">{flaggedCount}</p>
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
          <div className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Bedrijf</TableHead>
                  <TableHead className="w-[80px]">Status</TableHead>
                  <TableHead className="w-[130px]">Verificatie</TableHead>
                  <TableHead className="w-[110px]">Pakket</TableHead>
                  <TableHead className="text-center w-[60px] hidden lg:table-cell">V</TableHead>
                  <TableHead className="text-right w-[90px]">
                    <button
                      type="button"
                      onClick={() => setMrrSortDir(d => d === 'desc' ? 'asc' : d === 'asc' ? 'none' : 'desc')}
                      className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                      title="Sorteer op MRR"
                    >
                      MRR
                      {mrrSortDir === 'desc' ? <ArrowDown className="h-3 w-3" /> : mrrSortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-50" />}
                    </button>
                  </TableHead>
                  <TableHead className="w-[100px] hidden md:table-cell">Onboarding</TableHead>
                  <TableHead className="w-[80px]">API</TableHead>
                  <TableHead className="text-center w-[100px] hidden xl:table-cell">V / C / R</TableHead>
                  <TableHead className="w-[100px] hidden lg:table-cell">Geregistreerd</TableHead>
                  <TableHead className="text-right w-[80px]">Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedCompanies.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                      {searchQuery || verificationFilter !== 'all' ? 'Geen bedrijven gevonden' : 'Nog geen bedrijven'}
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedCompanies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{company.name}{company.is_demo && <Badge variant="outline" className="ml-2 text-xs">Demo</Badge>}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="font-mono text-xs p-0 h-auto hover:bg-transparent hover:text-primary text-muted-foreground"
                            onClick={() => openKboSearch(company.kbo_number)}
                          >
                            {company.kbo_number}
                            <ExternalLink className="h-3 w-3 ml-1" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(company.status)}</TableCell>
                      <TableCell>
                        <Select
                          value={company.admin_verification_status || 'pending'}
                          onValueChange={(value) => updateVerification.mutate({ companyId: company.id, status: value })}
                        >
                          <SelectTrigger className="w-[140px] h-8">
                            <SelectValue>
                              {getVerificationBadge(company.admin_verification_status)}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">
                              <div className="flex items-center gap-2">
                                <Clock className="h-3 w-3 text-yellow-600" />
                                Nieuw
                              </div>
                            </SelectItem>
                            <SelectItem value="verified">
                              <div className="flex items-center gap-2">
                                <CheckCircle className="h-3 w-3 text-green-600" />
                                Geverifieerd
                              </div>
                            </SelectItem>
                            <SelectItem value="flagged">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="h-3 w-3 text-red-600" />
                                Probleem
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        {company.billing_plan_name ? (
                          <div className="flex flex-col">
                            <Badge variant="outline" className="w-fit">{company.billing_plan_name.replace(/^APEX\s+/i, '')}</Badge>
                            <span className="text-[10px] text-muted-foreground mt-0.5">
                              {company.billing_cycle === 'yearly' ? '/jaar' : '/maand'}
                            </span>
                            {company.lifecycle_state && company.lifecycle_state !== 'active_paid_subscription' && (
                              <Badge variant="outline" className="mt-1 w-fit text-[10px] text-amber-700 border-amber-500/30 bg-amber-500/5">
                                {company.lifecycle_state.replace(/_/g, ' ')}
                              </Badge>
                            )}
                            {company.cancel_at_period_end && (
                              <span className="text-[10px] text-yellow-600 mt-0.5">opzeg gepland</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center hidden lg:table-cell">
                        {company.billing_vehicle_count ?? <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {company.is_demo ? (
                          <span className="text-xs text-muted-foreground font-normal">Demo</span>
                        ) : company.is_internal ? (
                          <span className="text-xs text-muted-foreground font-normal">Intern</span>
                        ) : company.has_active_subscription && company.billing_mrr !== null ? (
                          <span className="text-foreground">{fmtEur(company.billing_mrr)}<span className="text-xs text-muted-foreground font-normal">/m</span></span>
                        ) : (
                          <span className="text-xs text-muted-foreground font-normal">—</span>
                        )}

                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="w-24">
                          <Progress value={getOnboardingProgress(company)} className="h-2" />
                          <p className="text-xs text-muted-foreground mt-1">
                            {company.onboarding_completed_at ? 'Voltooid' : `Stap ${company.onboarding_step || 1}/4`}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {company.api_status === 'full' ? (
                          <Badge className="bg-green-500/10 text-green-600 border-green-500/20" title="Volledige integratie: productie + ritten">
                            <CheckCircle className="h-3 w-3 mr-1" /> API
                          </Badge>
                        ) : company.api_status === 'partial' ? (
                          <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20" title="Gedeeltelijk: nog in test of geen ritten">
                            <Clock className="h-3 w-3 mr-1" /> API
                          </Badge>
                        ) : (
                          <Badge className="bg-red-500/10 text-red-600 border-red-500/20" title="Geen API koppeling">
                            <XCircle className="h-3 w-3 mr-1" /> API
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center hidden xl:table-cell">
                        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-0.5"><Car className="h-3 w-3" />{company.vehicles_count}</span>
                          <span className="flex items-center gap-0.5"><Users className="h-3 w-3" />{company.drivers_count}</span>
                          <span className="flex items-center gap-0.5"><Route className="h-3 w-3" />{company.rides_count}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground hidden lg:table-cell">
                        {format(new Date(company.created_at), 'dd MMM yyyy', { locale: nl })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            title="Details"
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
                            title="Verwijderen"
                            onClick={() => handleDeleteClick(company)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bedrijf Details</DialogTitle>
          </DialogHeader>
          {selectedCompany && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Bedrijfsnaam</p>
                  <p className="font-medium">{selectedCompany.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(selectedCompany.status)}
                    {getVerificationBadge(selectedCompany.admin_verification_status)}
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">KBO Nummer</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="font-mono p-0 h-auto hover:bg-transparent hover:text-primary"
                    onClick={() => openKboSearch(selectedCompany.kbo_number)}
                  >
                    {selectedCompany.kbo_number}
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </Button>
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

              {/* Abonnement (billing snapshot) */}
              <div className="border-t pt-4">
                <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Euro className="h-4 w-4 text-primary" />
                  Abonnement
                </p>
                {selectedCompany.billing_plan_name ? (
                  <div className="grid grid-cols-2 gap-4 bg-muted/30 p-4 rounded-md">
                    <div>
                      <p className="text-xs text-muted-foreground">Pakket</p>
                      <p className="font-medium">{selectedCompany.billing_plan_name} <span className="text-xs text-muted-foreground">({selectedCompany.billing_cycle === 'yearly' ? 'jaarlijks' : 'maandelijks'})</span></p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Voertuigen</p>
                      <p className="font-medium">{selectedCompany.billing_vehicle_count ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Prijs / voertuig</p>
                      <p className="font-medium">{selectedCompany.billing_price_per_unit !== null ? `${fmtEur2(selectedCompany.billing_price_per_unit)}/m` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">MRR</p>
                      <p className="font-bold text-primary text-lg">{selectedCompany.has_active_subscription && selectedCompany.billing_mrr !== null ? `${fmtEur2(selectedCompany.billing_mrr)}/m` : '—'}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">Nog geen actief abonnement</p>
                )}

                {/* Status badge + admin actions — beschikbaar voor elk abonnement (manual + Stripe) */}
                {(() => {
                  const isPaused =
                    selectedCompany.manual_status === 'paused' ||
                    selectedCompany.lifecycle_state === 'paused';
                  const isActive =
                    !isPaused &&
                    (selectedCompany.has_active_subscription ||
                      selectedCompany.manual_status === 'active' ||
                      selectedCompany.lifecycle_state === 'active_paid_subscription');
                  if (!isActive && !isPaused) return null;
                  const isStripe = selectedCompany.subscription_source === 'stripe' || !!selectedCompany.stripe_subscription_id;
                  return (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {isPaused && (
                        <Badge variant="outline" className="text-amber-600 border-amber-500/50">⏸ Gepauzeerd</Badge>
                      )}
                      {isActive && (
                        <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Actief</Badge>
                      )}
                      {isStripe && (
                        <Badge variant="outline" className="text-xs">Stripe</Badge>
                      )}
                      <div className="ml-auto flex flex-wrap gap-2">
                        {isActive && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { setSubActionReason(''); setSubActionDialog({ type: 'pause', companyId: selectedCompany.id }); }}
                          >
                            Pauzeren
                          </Button>
                        )}
                        {isPaused && (
                          <Button
                            size="sm"
                            onClick={() => { setSubActionReason(''); setSubActionDialog({ type: 'resume', companyId: selectedCompany.id }); }}
                          >
                            Hervatten
                          </Button>
                        )}
                        {(isActive || isPaused) && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => { setSubActionReason(''); setSubActionDialog({ type: 'cancel', companyId: selectedCompany.id }); }}
                          >
                            Stopzetten
                          </Button>
                        )}
                      </div>
                      {isStripe && (
                        <p className="w-full text-xs text-muted-foreground mt-1">
                          Let op: dit wijzigt enkel de interne lifecycle. De Stripe-billing moet apart in Stripe worden stopgezet of gepauzeerd om verdere facturatie te voorkomen.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Admin Notes */}
              {selectedCompany.admin_notes && (
                <div className="border-t pt-4">
                  <p className="text-sm text-muted-foreground mb-1">Admin Notities</p>
                  <p className="text-sm bg-muted/50 p-3 rounded-md">{selectedCompany.admin_notes}</p>
                </div>
              )}

              {/* Onboarding Progress */}
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-2">Onboarding Voortgang</p>
                <Progress value={getOnboardingProgress(selectedCompany)} className="h-3" />
                <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                  <span>Stap {selectedCompany.onboarding_step || 1} van 4</span>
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
                  <p className="text-xl font-bold">{selectedCompany.api_status === 'full' ? 'Volledig' : selectedCompany.api_status === 'partial' ? 'Deels' : 'Nee'}</p>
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

      {/* Notes Dialog */}
      <Dialog open={showNotesDialog} onOpenChange={setShowNotesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Admin Notities</DialogTitle>
            <DialogDescription>
              Voeg interne notities toe over dit bedrijf (bijv. KBO verificatie resultaat).
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Notities..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNotesDialog(false)}>
              Annuleren
            </Button>
            <Button
              onClick={handleSaveNotes}
              disabled={updateVerification.isPending}
            >
              Opslaan
            </Button>
          </DialogFooter>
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
              <p>Weet je zeker dat je <strong>{companyToDelete?.name}</strong> wilt verwijderen?</p>
              <p className="text-destructive font-medium">Dit zal OOK alle gerelateerde data permanent verwijderen:</p>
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

      {/* Second Confirmation Dialog */}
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
            <Button variant="outline" onClick={handleCancelDelete}>Annuleren</Button>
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

      <GrantSubscriptionDialog
        open={grantDialogOpen}
        onOpenChange={setGrantDialogOpen}
        presetCompanyId={grantPresetCompanyId}
      />

      <AdminFullOnboardingDialog
        open={fullOnboardingOpen}
        onOpenChange={setFullOnboardingOpen}
      />

      <AlertDialog open={!!subActionDialog} onOpenChange={(o) => { if (!o) { setSubActionDialog(null); setSubActionReason(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {subActionDialog?.type === 'pause' && 'Abonnement pauzeren'}
              {subActionDialog?.type === 'resume' && 'Abonnement hervatten'}
              {subActionDialog?.type === 'cancel' && 'Abonnement stopzetten'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {subActionDialog?.type === 'pause' && 'Tijdens de pauze heeft het bedrijf geen actief abonnement en worden er geen factuur-herinneringen verstuurd. Je kan later opnieuw hervatten.'}
              {subActionDialog?.type === 'resume' && 'Het abonnement wordt opnieuw actief gezet. Factuur-herinneringen worden hervat.'}
              {subActionDialog?.type === 'cancel' && 'Dit zet het abonnement definitief stop. Het bedrijf moet een nieuw abonnement activeren om opnieuw toegang te krijgen.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {subActionDialog?.type !== 'resume' && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Reden {subActionDialog?.type === 'cancel' ? '(verplicht)' : '(optioneel)'}</label>
              <Textarea
                value={subActionReason}
                onChange={(e) => setSubActionReason(e.target.value)}
                placeholder="Korte audit-notitie..."
                rows={3}
              />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              disabled={subscriptionAction.isPending || (subActionDialog?.type === 'cancel' && !subActionReason.trim())}
              onClick={(e) => {
                e.preventDefault();
                if (!subActionDialog) return;
                subscriptionAction.mutate({
                  type: subActionDialog.type,
                  companyId: subActionDialog.companyId,
                  reason: subActionReason.trim() || undefined,
                });
              }}
              className={subActionDialog?.type === 'cancel' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
            >
              {subscriptionAction.isPending ? 'Bezig...' :
                subActionDialog?.type === 'pause' ? 'Pauzeren' :
                subActionDialog?.type === 'resume' ? 'Hervatten' : 'Stopzetten'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
