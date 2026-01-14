import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface PendingDocument {
  id: string;
  source_table: 'company' | 'driver' | 'vehicle';
  document_type: string;
  file_url: string;
  expiry_date: string | null;
  created_at: string;
  entity_id: string;
  entity_name: string;
  company_id: string;
  company_name: string;
  status: string;
  admin_feedback: string | null;
  reviewed_at: string | null;
}

export function usePendingDocuments() {
  return useQuery({
    queryKey: ['pending-documents'],
    queryFn: async (): Promise<PendingDocument[]> => {
      const documents: PendingDocument[] = [];

      // Fetch company documents
      const { data: companyDocs, error: companyError } = await supabase
        .from('company_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          company:companies(id, name)
        `)
        .eq('status', 'pending_validation')
        .order('created_at', { ascending: true });

      if (companyError) throw companyError;

      companyDocs?.forEach(doc => {
        if (doc.company) {
          documents.push({
            id: doc.id,
            source_table: 'company',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.company.id,
            entity_name: doc.company.name,
            company_id: doc.company.id,
            company_name: doc.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Fetch driver documents
      const { data: driverDocs, error: driverError } = await supabase
        .from('driver_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          driver:drivers(id, name, company:companies(id, name))
        `)
        .eq('status', 'pending_validation')
        .order('created_at', { ascending: true });

      if (driverError) throw driverError;

      driverDocs?.forEach(doc => {
        if (doc.driver && doc.driver.company) {
          documents.push({
            id: doc.id,
            source_table: 'driver',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.driver.id,
            entity_name: doc.driver.name,
            company_id: doc.driver.company.id,
            company_name: doc.driver.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Fetch vehicle documents
      const { data: vehicleDocs, error: vehicleError } = await supabase
        .from('vehicle_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          vehicle:vehicles(id, nummerplaat, company:companies(id, name))
        `)
        .eq('status', 'pending_validation')
        .order('created_at', { ascending: true });

      if (vehicleError) throw vehicleError;

      vehicleDocs?.forEach(doc => {
        if (doc.vehicle && doc.vehicle.company) {
          documents.push({
            id: doc.id,
            source_table: 'vehicle',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.vehicle.id,
            entity_name: doc.vehicle.nummerplaat,
            company_id: doc.vehicle.company.id,
            company_name: doc.vehicle.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Sort by created_at (oldest first)
      return documents.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    },
  });
}

export function useRecentDecisions() {
  return useQuery({
    queryKey: ['recent-document-decisions'],
    queryFn: async (): Promise<PendingDocument[]> => {
      const documents: PendingDocument[] = [];

      // Fetch recent company document decisions
      const { data: companyDocs } = await supabase
        .from('company_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          company:companies(id, name)
        `)
        .in('status', ['active', 'rejected'])
        .not('reviewed_at', 'is', null)
        .order('reviewed_at', { ascending: false })
        .limit(10);

      companyDocs?.forEach(doc => {
        if (doc.company) {
          documents.push({
            id: doc.id,
            source_table: 'company',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.company.id,
            entity_name: doc.company.name,
            company_id: doc.company.id,
            company_name: doc.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Fetch recent driver document decisions
      const { data: driverDocs } = await supabase
        .from('driver_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          driver:drivers(id, name, company:companies(id, name))
        `)
        .in('status', ['active', 'rejected'])
        .not('reviewed_at', 'is', null)
        .order('reviewed_at', { ascending: false })
        .limit(10);

      driverDocs?.forEach(doc => {
        if (doc.driver && doc.driver.company) {
          documents.push({
            id: doc.id,
            source_table: 'driver',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.driver.id,
            entity_name: doc.driver.name,
            company_id: doc.driver.company.id,
            company_name: doc.driver.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Fetch recent vehicle document decisions
      const { data: vehicleDocs } = await supabase
        .from('vehicle_documents')
        .select(`
          id, document_type, file_url, expiry_date, created_at, status, admin_feedback, reviewed_at,
          vehicle:vehicles(id, nummerplaat, company:companies(id, name))
        `)
        .in('status', ['active', 'rejected'])
        .not('reviewed_at', 'is', null)
        .order('reviewed_at', { ascending: false })
        .limit(10);

      vehicleDocs?.forEach(doc => {
        if (doc.vehicle && doc.vehicle.company) {
          documents.push({
            id: doc.id,
            source_table: 'vehicle',
            document_type: doc.document_type,
            file_url: doc.file_url,
            expiry_date: doc.expiry_date,
            created_at: doc.created_at,
            entity_id: doc.vehicle.id,
            entity_name: doc.vehicle.nummerplaat,
            company_id: doc.vehicle.company.id,
            company_name: doc.vehicle.company.name,
            status: doc.status,
            admin_feedback: doc.admin_feedback,
            reviewed_at: doc.reviewed_at,
          });
        }
      });

      // Sort by reviewed_at (newest first)
      return documents
        .sort((a, b) => 
          new Date(b.reviewed_at || 0).getTime() - new Date(a.reviewed_at || 0).getTime()
        )
        .slice(0, 20);
    },
  });
}

export function useApproveDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, sourceTable }: { id: string; sourceTable: 'company' | 'driver' | 'vehicle' }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Niet ingelogd');

      const tableName = `${sourceTable}_documents` as const;
      
      const { error } = await supabase
        .from(tableName)
        .update({
          status: 'active',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user.id,
        })
        .eq('id', id);

      if (error) throw error;

      // Log activity
      await supabase.from('admin_activity_log').insert({
        admin_user_id: user.id,
        action: 'document_approved',
        entity_type: 'document',
        entity_id: id,
        details: { source_table: sourceTable },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-documents'] });
      queryClient.invalidateQueries({ queryKey: ['recent-document-decisions'] });
      toast.success('Document goedgekeurd');
    },
    onError: (error) => {
      toast.error('Fout bij goedkeuren: ' + error.message);
    },
  });
}

export function useRejectDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      id, 
      sourceTable, 
      feedback 
    }: { 
      id: string; 
      sourceTable: 'company' | 'driver' | 'vehicle'; 
      feedback: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Niet ingelogd');

      const tableName = `${sourceTable}_documents` as const;
      
      const { error } = await supabase
        .from(tableName)
        .update({
          status: 'rejected',
          admin_feedback: feedback,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user.id,
        })
        .eq('id', id);

      if (error) throw error;

      // Log activity
      await supabase.from('admin_activity_log').insert({
        admin_user_id: user.id,
        action: 'document_rejected',
        entity_type: 'document',
        entity_id: id,
        details: { source_table: sourceTable, feedback },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-documents'] });
      queryClient.invalidateQueries({ queryKey: ['recent-document-decisions'] });
      toast.success('Document afgewezen');
    },
    onError: (error) => {
      toast.error('Fout bij afwijzen: ' + error.message);
    },
  });
}
