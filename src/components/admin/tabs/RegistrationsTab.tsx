import { useState } from 'react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  MoreHorizontal,
  Eye,
  FileText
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { useRegistrations, Registration } from '@/hooks/useRegistrations';

export function RegistrationsTab() {
  const { 
    registrations, 
    isLoading, 
    approveRegistration, 
    rejectRegistration 
  } = useRegistrations();
  
  const [selectedRegistration, setSelectedRegistration] = useState<Registration | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const pendingRegistrations = registrations.filter(r => r.status === 'pending');
  const processedRegistrations = registrations.filter(r => r.status !== 'pending');

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500"><Clock className="h-3 w-3 mr-1" /> Wachtend</Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-green-500 border-green-500"><CheckCircle className="h-3 w-3 mr-1" /> Goedgekeurd</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="text-red-500 border-red-500"><XCircle className="h-3 w-3 mr-1" /> Afgewezen</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleApprove = async (registration: Registration) => {
    await approveRegistration.mutateAsync(registration);
  };

  const handleReject = async () => {
    if (selectedRegistration) {
      await rejectRegistration.mutateAsync({ 
        id: selectedRegistration.id, 
        reason: rejectReason 
      });
      setShowRejectDialog(false);
      setRejectReason('');
      setSelectedRegistration(null);
    }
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
      <div>
        <h2 className="text-2xl font-bold text-foreground">Registratie Aanvragen</h2>
        <p className="text-muted-foreground">Beheer nieuwe bedrijfsaanmeldingen</p>
      </div>

      {/* Pending Registrations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-yellow-500" />
            Wachtende aanvragen ({pendingRegistrations.length})
          </CardTitle>
          <CardDescription>Aanvragen die wachten op beoordeling</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingRegistrations.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              Geen wachtende aanvragen
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>KBO</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Aangevraagd</TableHead>
                  <TableHead className="text-right">Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingRegistrations.map((reg) => (
                  <TableRow key={reg.id}>
                    <TableCell className="font-medium">{reg.company_name}</TableCell>
                    <TableCell className="font-mono text-sm">{reg.kbo_number}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <p>{reg.contact_name}</p>
                        <p className="text-muted-foreground">{reg.contact_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {format(new Date(reg.created_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => {
                            setSelectedRegistration(reg);
                            setShowDetailsDialog(true);
                          }}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={() => handleApprove(reg)}
                          disabled={approveRegistration.isPending}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Goedkeuren
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive"
                          onClick={() => {
                            setSelectedRegistration(reg);
                            setShowRejectDialog(true);
                          }}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Processed Registrations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Verwerkte aanvragen ({processedRegistrations.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {processedRegistrations.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              Geen verwerkte aanvragen
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>KBO</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verwerkt op</TableHead>
                  <TableHead>Notities</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {processedRegistrations.slice(0, 10).map((reg) => (
                  <TableRow key={reg.id}>
                    <TableCell className="font-medium">{reg.company_name}</TableCell>
                    <TableCell className="font-mono text-sm">{reg.kbo_number}</TableCell>
                    <TableCell>{getStatusBadge(reg.status)}</TableCell>
                    <TableCell>
                      {format(new Date(reg.updated_at), 'dd MMM yyyy', { locale: nl })}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {reg.notes || '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registratie Details</DialogTitle>
          </DialogHeader>
          {selectedRegistration && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Bedrijfsnaam</p>
                  <p className="font-medium">{selectedRegistration.company_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">KBO Nummer</p>
                  <p className="font-mono">{selectedRegistration.kbo_number}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">BTW Nummer</p>
                  <p className="font-mono">{selectedRegistration.btw_number || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Aangevraagd op</p>
                  <p>{format(new Date(selectedRegistration.created_at), 'dd MMMM yyyy HH:mm', { locale: nl })}</p>
                </div>
              </div>
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-2">Contactpersoon</p>
                <p className="font-medium">{selectedRegistration.contact_name}</p>
                <p className="text-sm">{selectedRegistration.contact_email}</p>
                {selectedRegistration.contact_phone && (
                  <p className="text-sm">{selectedRegistration.contact_phone}</p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>
              Sluiten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registratie Afwijzen</DialogTitle>
            <DialogDescription>
              Geef een reden voor het afwijzen van deze aanvraag.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reden voor afwijzing..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Annuleren
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleReject}
              disabled={rejectRegistration.isPending}
            >
              Afwijzen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
