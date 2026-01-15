import { useState } from 'react';
import { format, subDays } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  ExternalLink,
  Building2,
  Search,
  CreditCard,
  Key
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { useCompanyMonitoring } from '@/hooks/useCompanyMonitoring';

export function RegistrationsTab() {
  const { 
    companies, 
    isLoading, 
    updateVerificationStatus 
  } = useCompanyMonitoring();
  
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [showNotesDialog, setShowNotesDialog] = useState(false);
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter companies based on search
  const filteredCompanies = companies.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.kbo_number.includes(searchQuery) ||
    c.contact_email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Recent companies (last 30 days)
  const thirtyDaysAgo = subDays(new Date(), 30);
  const recentCompanies = filteredCompanies.filter(
    c => new Date(c.created_at) >= thirtyDaysAgo
  );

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

  const handleStatusChange = async (companyId: string, newStatus: string) => {
    await updateVerificationStatus.mutateAsync({ 
      companyId, 
      status: newStatus 
    });
  };

  const handleSaveNotes = async () => {
    if (selectedCompanyId) {
      await updateVerificationStatus.mutateAsync({ 
        companyId: selectedCompanyId, 
        notes 
      });
      setShowNotesDialog(false);
      setNotes('');
      setSelectedCompanyId(null);
    }
  };

  const openKboSearch = (kboNumber: string) => {
    window.open(
      `https://kbopub.economie.fgov.be/kbopub/zoeknummerform.html?nummer=${kboNumber}`,
      '_blank'
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[400px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Bedrijven Monitoring</h2>
          <p className="text-muted-foreground">Overzicht van nieuwe registraties en verificatie status</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Zoek op naam, KBO of email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Nieuw (30 dagen)</p>
                <p className="text-2xl font-bold">{recentCompanies.filter(c => !c.admin_verification_status || c.admin_verification_status === 'pending').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Geverifieerd</p>
                <p className="text-2xl font-bold">{companies.filter(c => c.admin_verification_status === 'verified').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/10">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Geflagd</p>
                <p className="text-2xl font-bold">{companies.filter(c => c.admin_verification_status === 'flagged').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Registrations Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Recente Registraties ({recentCompanies.length})
          </CardTitle>
          <CardDescription>Bedrijven geregistreerd in de afgelopen 30 dagen</CardDescription>
        </CardHeader>
        <CardContent>
          {recentCompanies.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'Geen bedrijven gevonden' : 'Geen recente registraties'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bedrijf</TableHead>
                    <TableHead>KBO</TableHead>
                    <TableHead>Manager</TableHead>
                    <TableHead>Geregistreerd</TableHead>
                    <TableHead>API</TableHead>
                    <TableHead>Verificatie</TableHead>
                    <TableHead className="text-right">Acties</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentCompanies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell className="font-medium">{company.name}</TableCell>
                      <TableCell>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="font-mono text-sm p-0 h-auto hover:bg-transparent hover:text-primary"
                          onClick={() => openKboSearch(company.kbo_number)}
                        >
                          {company.kbo_number}
                          <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="text-muted-foreground">{company.contact_email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {format(new Date(company.created_at), 'dd MMM yyyy', { locale: nl })}
                      </TableCell>
                      <TableCell>
                        {company.has_api_credentials ? (
                          <Badge variant="outline" className="text-green-600 border-green-500/50">
                            <Key className="h-3 w-3 mr-1" />
                            Gekoppeld
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Geen
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={company.admin_verification_status || 'pending'}
                          onValueChange={(value) => handleStatusChange(company.id, value)}
                        >
                          <SelectTrigger className="w-[140px]">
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
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCompanyId(company.id);
                            setNotes(company.admin_notes || '');
                            setShowNotesDialog(true);
                          }}
                        >
                          Notities
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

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
              disabled={updateVerificationStatus.isPending}
            >
              Opslaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}