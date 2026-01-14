import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Upload, FileText, Calendar, Trash2 } from 'lucide-react';

interface DocumentUploadProps {
  entityType: 'company' | 'driver' | 'vehicle';
  entityId: string;
  documentTypes: string[];
  onUploadComplete?: () => void;
}

interface Document {
  id: string;
  document_type: string;
  file_url: string;
  expiry_date: string | null;
  status: string;
}

export function DocumentUpload({ entityType, entityId, documentTypes, onUploadComplete }: DocumentUploadProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);

  useEffect(() => {
    fetchDocuments();
  }, [entityId]);

  const fetchDocuments = async () => {
    let query;
    
    if (entityType === 'company') {
      query = supabase
        .from('company_documents')
        .select('id, document_type, file_url, expiry_date, status')
        .eq('company_id', entityId);
    } else if (entityType === 'driver') {
      query = supabase
        .from('driver_documents')
        .select('id, document_type, file_url, expiry_date, status')
        .eq('driver_id', entityId);
    } else {
      query = supabase
        .from('vehicle_documents')
        .select('id, document_type, file_url, expiry_date, status')
        .eq('vehicle_id', entityId);
    }

    const { data, error } = await query;

    if (error) {
      toast.error('Kon documenten niet laden');
    } else {
      setDocuments(data || []);
    }
    setIsLoading(false);
  };

  const handleUpload = async (docType: string, file: File, expiryDate: string | null) => {
    setUploading(docType);
    
    try {
      // Get company ID for storage path
      let companyId = entityId;
      if (entityType === 'driver') {
        const { data } = await supabase
          .from('drivers')
          .select('company_id')
          .eq('id', entityId)
          .single();
        companyId = data?.company_id || entityId;
      } else if (entityType === 'vehicle') {
        const { data } = await supabase
          .from('vehicles')
          .select('company_id')
          .eq('id', entityId)
          .single();
        companyId = data?.company_id || entityId;
      }

      // Upload file to storage
      const fileName = `${companyId}/${entityType}s/${entityId}/${docType}_${Date.now()}.${file.name.split('.').pop()}`;
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('documents')
        .getPublicUrl(fileName);

      // Check if document already exists
      const existing = documents.find((d) => d.document_type === docType);
      
      if (existing) {
        // Update existing document based on entity type
        let updateQuery;
        if (entityType === 'company') {
          updateQuery = supabase
            .from('company_documents')
            .update({
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            })
            .eq('id', existing.id);
        } else if (entityType === 'driver') {
          updateQuery = supabase
            .from('driver_documents')
            .update({
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            })
            .eq('id', existing.id);
        } else {
          updateQuery = supabase
            .from('vehicle_documents')
            .update({
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            })
            .eq('id', existing.id);
        }
        
        const { error } = await updateQuery;
        if (error) throw error;
      } else {
        // Insert new document based on entity type
        let insertQuery;
        if (entityType === 'company') {
          insertQuery = supabase
            .from('company_documents')
            .insert({
              company_id: entityId,
              document_type: docType as 'exploitatievergunning',
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            });
        } else if (entityType === 'driver') {
          insertQuery = supabase
            .from('driver_documents')
            .insert({
              driver_id: entityId,
              document_type: docType as 'passport_id' | 'rijbewijs' | 'bestuurderspas',
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            });
        } else {
          insertQuery = supabase
            .from('vehicle_documents')
            .insert({
              vehicle_id: entityId,
              document_type: docType as 'keuringsbewijs' | 'papieren_wagen' | 'exploitatievergunning',
              file_url: urlData.publicUrl,
              expiry_date: expiryDate,
              status: 'pending_validation',
            });
        }
        
        const { error } = await insertQuery;
        if (error) throw error;
      }

      toast.success('Document geüpload');
      fetchDocuments();
      onUploadComplete?.();
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Kon document niet uploaden');
    } finally {
      setUploading(null);
    }
  };

  const handleDelete = async (docId: string) => {
    let deleteQuery;
    if (entityType === 'company') {
      deleteQuery = supabase.from('company_documents').delete().eq('id', docId);
    } else if (entityType === 'driver') {
      deleteQuery = supabase.from('driver_documents').delete().eq('id', docId);
    } else {
      deleteQuery = supabase.from('vehicle_documents').delete().eq('id', docId);
    }

    const { error } = await deleteQuery;

    if (error) {
      toast.error('Kon document niet verwijderen');
    } else {
      toast.success('Document verwijderd');
      fetchDocuments();
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'rejected': return 'bg-red-500/20 text-red-500';
      case 'expired': return 'bg-orange-500/20 text-orange-500';
      default: return 'bg-gray-500/20 text-gray-500';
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

  if (isLoading) {
    return <div className="text-center py-4">Laden...</div>;
  }

  return (
    <div className="space-y-4">
      {documentTypes.map((docType) => {
        const existingDoc = documents.find((d) => d.document_type === docType);
        
        return (
          <div key={docType} className="border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">{getDocumentLabel(docType)}</span>
              </div>
              {existingDoc && (
                <Badge className={getStatusColor(existingDoc.status)}>
                  {existingDoc.status === 'active' ? 'Goedgekeurd' :
                   existingDoc.status === 'pending_validation' ? 'In behandeling' :
                   existingDoc.status === 'rejected' ? 'Afgewezen' :
                   existingDoc.status === 'expired' ? 'Verlopen' : existingDoc.status}
                </Badge>
              )}
            </div>

            {existingDoc ? (
              <div className="flex items-center justify-between bg-muted/50 rounded p-3">
                <div className="flex items-center gap-4">
                  <a
                    href={existingDoc.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Bekijk document
                  </a>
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
                  onClick={() => handleDelete(existingDoc.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ) : (
              <DocumentUploadForm
                docType={docType}
                isUploading={uploading === docType}
                onUpload={handleUpload}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

interface DocumentUploadFormProps {
  docType: string;
  isUploading: boolean;
  onUpload: (docType: string, file: File, expiryDate: string | null) => void;
}

function DocumentUploadForm({ docType, isUploading, onUpload }: DocumentUploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState('');

  const handleSubmit = () => {
    if (file) {
      onUpload(docType, file, expiryDate || null);
      setFile(null);
      setExpiryDate('');
    }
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
            disabled={isUploading}
          />
        </div>
        <div>
          <Label htmlFor={`expiry-${docType}`}>Vervaldatum (optioneel)</Label>
          <Input
            id={`expiry-${docType}`}
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            disabled={isUploading}
          />
        </div>
      </div>
      <Button onClick={handleSubmit} disabled={!file || isUploading}>
        <Upload className="h-4 w-4 mr-2" />
        {isUploading ? 'Uploaden...' : 'Uploaden'}
      </Button>
    </div>
  );
}
