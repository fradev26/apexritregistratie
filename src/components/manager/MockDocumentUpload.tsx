import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Upload, FileText, Calendar, Trash2 } from 'lucide-react';

interface MockDocumentUploadProps {
  documentTypes: string[];
}

interface MockDocument {
  document_type: string;
  file_url: string;
  expiry_date: string | null;
  status: string;
}

// Mock documents - some uploaded, some empty
const MOCK_EXISTING_DOCS: Record<string, MockDocument> = {
  passport_id: {
    document_type: 'passport_id',
    file_url: '#demo',
    expiry_date: '2026-01-01',
    status: 'pending_validation',
  },
  keuringsbewijs: {
    document_type: 'keuringsbewijs',
    file_url: '#demo',
    expiry_date: '2025-06-15',
    status: 'active',
  },
};

export function MockDocumentUpload({ documentTypes }: MockDocumentUploadProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'rejected': return 'bg-red-500/20 text-red-500';
      case 'expired': return 'bg-orange-500/20 text-orange-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Goedgekeurd';
      case 'pending_validation': return 'In behandeling';
      case 'rejected': return 'Afgewezen';
      case 'expired': return 'Verlopen';
      default: return status;
    }
  };

  const getDocumentLabel = (type: string) => {
    const labels: Record<string, string> = {
      exploitatievergunning: 'Exploitatievergunning',
      passport_id: 'Identiteitskaart / Paspoort',
      rijbewijs: 'Rijbewijs',
      bestuurderspas: 'Bestuurderspas',
      keuringsbewijs: 'Keuringsbewijs',
      papieren_wagen: 'Inschrijvingsbewijs',
    };
    return labels[type] || type;
  };

  const handleMockAction = () => {
    toast.info('Niet beschikbaar in dev mode');
  };

  return (
    <div className="space-y-4">
      {documentTypes.map((docType) => {
        const existingDoc = MOCK_EXISTING_DOCS[docType];
        
        return (
          <div key={docType} className="border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">{getDocumentLabel(docType)}</span>
              </div>
              {existingDoc && (
                <Badge className={getStatusColor(existingDoc.status)}>
                  {getStatusLabel(existingDoc.status)}
                </Badge>
              )}
            </div>

            {existingDoc ? (
              <div className="flex items-center justify-between bg-muted/50 rounded p-3">
                <div className="flex items-center gap-4">
                  <button
                    onClick={handleMockAction}
                    className="text-primary hover:underline"
                  >
                    Bekijk document
                  </button>
                  {existingDoc.expiry_date && (
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      Vervalt: {new Date(existingDoc.expiry_date).toLocaleDateString('nl-BE')}
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleMockAction}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ) : (
              <MockDocumentUploadForm docType={docType} />
            )}
          </div>
        );
      })}
    </div>
  );
}

interface MockDocumentUploadFormProps {
  docType: string;
}

function MockDocumentUploadForm({ docType }: MockDocumentUploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState('');

  const handleMockUpload = () => {
    toast.info('Niet beschikbaar in dev mode');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <Label htmlFor={`file-${docType}`}>Bestand</Label>
          <Input
            id={`file-${docType}`}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div>
          <Label htmlFor={`expiry-${docType}`}>Vervaldatum (optioneel)</Label>
          <Input
            id={`expiry-${docType}`}
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
        </div>
      </div>
      <Button onClick={handleMockUpload} disabled={!file}>
        <Upload className="h-4 w-4 mr-2" />
        Uploaden
      </Button>
    </div>
  );
}
