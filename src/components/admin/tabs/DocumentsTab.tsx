import { useState } from 'react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  FileCheck, 
  FileX, 
  Eye, 
  Check, 
  X, 
  Building2, 
  User, 
  Car,
  Clock,
  FileText,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { 
  usePendingDocuments, 
  useRecentDecisions, 
  useApproveDocument, 
  useRejectDocument,
  PendingDocument 
} from '@/hooks/useDocumentValidation';

const documentTypeLabels: Record<string, string> = {
  // Company documents
  exploitatievergunning: 'Exploitatievergunning',
  // Driver documents
  passport_id: 'Paspoort/ID',
  rijbewijs: 'Rijbewijs',
  bestuurderspas: 'Bestuurderspas',
  // Vehicle documents
  keuringsbewijs: 'Keuringsbewijs',
  papieren_wagen: 'Papieren Wagen',
};

const sourceTableLabels: Record<string, string> = {
  company: 'Bedrijf',
  driver: 'Chauffeur',
  vehicle: 'Voertuig',
};

const sourceTableIcons: Record<string, typeof Building2> = {
  company: Building2,
  driver: User,
  vehicle: Car,
};

const quickRejectReasons = [
  'Document onleesbaar',
  'Vervaldatum niet zichtbaar',
  'Verkeerd document type',
  'Document verlopen',
  'Slechte beeldkwaliteit',
];

export default function DocumentsTab() {
  const { data: pendingDocs, isLoading: loadingPending } = usePendingDocuments();
  const { data: recentDecisions, isLoading: loadingRecent } = useRecentDecisions();
  const approveDocument = useApproveDocument();
  const rejectDocument = useRejectDocument();

  const [previewDoc, setPreviewDoc] = useState<PendingDocument | null>(null);
  const [rejectDoc, setRejectDoc] = useState<PendingDocument | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState('');

  const handleApprove = (doc: PendingDocument) => {
    approveDocument.mutate({ 
      id: doc.id, 
      sourceTable: doc.source_table,
      documentType: doc.document_type,
      entityId: doc.entity_id,
      entityName: doc.entity_name,
    });
  };

  const handleRejectSubmit = () => {
    if (!rejectDoc || !rejectFeedback.trim()) return;
    rejectDocument.mutate(
      { 
        id: rejectDoc.id, 
        sourceTable: rejectDoc.source_table, 
        feedback: rejectFeedback,
        documentType: rejectDoc.document_type,
        entityId: rejectDoc.entity_id,
        entityName: rejectDoc.entity_name,
      },
      { onSuccess: () => { setRejectDoc(null); setRejectFeedback(''); } }
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Goedgekeurd</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Afgewezen</Badge>;
      case 'pending_validation':
        return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Wachtend</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Wachtend op Review</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {loadingPending ? '...' : pendingDocs?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">documenten</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Goedgekeurd</CardTitle>
            <FileCheck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {loadingRecent ? '...' : recentDecisions?.filter(d => d.status === 'active').length || 0}
            </div>
            <p className="text-xs text-muted-foreground">laatste 20 beslissingen</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Afgewezen</CardTitle>
            <FileX className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {loadingRecent ? '...' : recentDecisions?.filter(d => d.status === 'rejected').length || 0}
            </div>
            <p className="text-xs text-muted-foreground">laatste 20 beslissingen</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Documents Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-yellow-600" />
            Documenten Wachtend op Validatie
          </CardTitle>
          <CardDescription>
            Review en keur documenten goed of wijs ze af met feedback
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingPending ? (
            <p className="text-muted-foreground text-center py-8">Laden...</p>
          ) : !pendingDocs?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileCheck className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Geen documenten wachten op validatie</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Entiteit</TableHead>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Geüpload</TableHead>
                  <TableHead>Vervaldatum</TableHead>
                  <TableHead className="text-right">Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingDocs.map((doc) => {
                  const SourceIcon = sourceTableIcons[doc.source_table];
                  return (
                    <TableRow key={`${doc.source_table}-${doc.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">
                            {documentTypeLabels[doc.document_type] || doc.document_type}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <SourceIcon className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium">{doc.entity_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {sourceTableLabels[doc.source_table]}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{doc.company_name}</TableCell>
                      <TableCell>
                        {format(new Date(doc.created_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                      </TableCell>
                      <TableCell>
                        {doc.expiry_date 
                          ? format(new Date(doc.expiry_date), 'dd MMM yyyy', { locale: nl })
                          : <span className="text-muted-foreground">-</span>
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setPreviewDoc(doc)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            onClick={() => handleApprove(doc)}
                            disabled={approveDocument.isPending}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setRejectDoc(doc)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Decisions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recente Beslissingen</CardTitle>
          <CardDescription>Laatste 20 beoordeelde documenten</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingRecent ? (
            <p className="text-muted-foreground text-center py-8">Laden...</p>
          ) : !recentDecisions?.length ? (
            <p className="text-muted-foreground text-center py-8">Nog geen beslissingen genomen</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Entiteit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Beoordeeld</TableHead>
                  <TableHead>Feedback</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentDecisions.map((doc) => {
                  const SourceIcon = sourceTableIcons[doc.source_table];
                  return (
                    <TableRow key={`${doc.source_table}-${doc.id}`}>
                      <TableCell>
                        <span className="font-medium">
                          {documentTypeLabels[doc.document_type] || doc.document_type}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <SourceIcon className="h-4 w-4 text-muted-foreground" />
                          <span>{doc.entity_name}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(doc.status)}</TableCell>
                      <TableCell>
                        {doc.reviewed_at 
                          ? format(new Date(doc.reviewed_at), 'dd MMM HH:mm', { locale: nl })
                          : '-'
                        }
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {doc.admin_feedback || <span className="text-muted-foreground">-</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      <Dialog open={!!previewDoc} onOpenChange={() => setPreviewDoc(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Document Preview</DialogTitle>
            <DialogDescription>
              {previewDoc && (
                <span>
                  {documentTypeLabels[previewDoc.document_type] || previewDoc.document_type} - {previewDoc.entity_name}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {previewDoc && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Type:</span>{' '}
                  <span className="font-medium">{sourceTableLabels[previewDoc.source_table]}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Bedrijf:</span>{' '}
                  <span className="font-medium">{previewDoc.company_name}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Geüpload:</span>{' '}
                  <span className="font-medium">
                    {format(new Date(previewDoc.created_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                  </span>
                </div>
                {previewDoc.expiry_date && (
                  <div>
                    <span className="text-muted-foreground">Vervaldatum:</span>{' '}
                    <span className="font-medium">
                      {format(new Date(previewDoc.expiry_date), 'dd MMM yyyy', { locale: nl })}
                    </span>
                  </div>
                )}
              </div>

              <div className="border rounded-lg overflow-hidden bg-muted/50 min-h-[400px] flex items-center justify-center">
                {previewDoc.file_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                  <img 
                    src={previewDoc.file_url} 
                    alt="Document preview" 
                    className="max-h-[500px] object-contain"
                  />
                ) : previewDoc.file_url.match(/\.pdf$/i) ? (
                  <iframe 
                    src={previewDoc.file_url} 
                    className="w-full h-[500px]"
                    title="PDF Preview"
                  />
                ) : (
                  <div className="text-center p-8">
                    <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">Preview niet beschikbaar</p>
                    <Button asChild variant="outline">
                      <a href={previewDoc.file_url} target="_blank" rel="noopener noreferrer">
                        Download Document
                      </a>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewDoc(null)}>
              Sluiten
            </Button>
            {previewDoc && (
              <>
                <Button 
                  variant="destructive"
                  onClick={() => { setRejectDoc(previewDoc); setPreviewDoc(null); }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Afwijzen
                </Button>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => { handleApprove(previewDoc); setPreviewDoc(null); }}
                  disabled={approveDocument.isPending}
                >
                  <Check className="h-4 w-4 mr-2" />
                  Goedkeuren
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectDoc} onOpenChange={() => { setRejectDoc(null); setRejectFeedback(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Document Afwijzen</DialogTitle>
            <DialogDescription>
              Geef een reden op waarom dit document wordt afgewezen. De uploader zal deze feedback ontvangen.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {quickRejectReasons.map((reason) => (
                <Button
                  key={reason}
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectFeedback(reason)}
                  className={rejectFeedback === reason ? 'border-primary' : ''}
                >
                  {reason}
                </Button>
              ))}
            </div>
            
            <Textarea
              placeholder="Beschrijf waarom dit document wordt afgewezen..."
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              rows={4}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectDoc(null); setRejectFeedback(''); }}>
              Annuleren
            </Button>
            <Button 
              variant="destructive"
              onClick={handleRejectSubmit}
              disabled={!rejectFeedback.trim() || rejectDocument.isPending}
            >
              <X className="h-4 w-4 mr-2" />
              Afwijzen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
