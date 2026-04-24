import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface AdminTestPhaseStatus {
  successfulMessages: number;
  totalMessages: number;
  completedAt: string | null;
  environment: string;
  hasCredentials: boolean;
}

export function useAdminChironTestPhase() {
  const [isLoading, setIsLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const getTestPhaseStatus = useCallback(async (companyId: string): Promise<AdminTestPhaseStatus | null> => {
    setIsLoading(true);
    try {
      // Get API credentials
      const { data: credentials, error: credError } = await supabase
        .from('company_api_credentials')
        .select('environment, test_phase_completed_at')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .maybeSingle();

      if (credError) throw credError;

      if (!credentials) {
        return {
          successfulMessages: 0,
          totalMessages: 0,
          completedAt: null,
          environment: 'test',
          hasCredentials: false,
        };
      }

      // Get test rides
      const { data: testRides, error: ridesError } = await supabase
        .from('chiron_test_rides')
        .select('ritnummer, status, success')
        .eq('company_id', companyId);

      if (ridesError) throw ridesError;

      // Count UNIQUE (ritnummer, status) successful messages — matches manager-side logic
      const uniqueSuccess = new Set<string>();
      (testRides ?? []).forEach((r) => {
        if (r.success) uniqueSuccess.add(`${r.ritnummer}::${r.status}`);
      });
      const successfulMessages = uniqueSuccess.size;
      const totalMessages = testRides?.length || 0;

      return {
        successfulMessages,
        totalMessages,
        completedAt: credentials.test_phase_completed_at,
        environment: credentials.environment,
        hasCredentials: true,
      };
    } catch (error) {
      console.error('Error fetching test phase status:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resetTestPhase = useCallback(async (companyId: string): Promise<boolean> => {
    setIsResetting(true);
    try {
      // Delete all test rides for this company
      const { error: deleteError } = await supabase
        .from('chiron_test_rides')
        .delete()
        .eq('company_id', companyId);

      if (deleteError) throw deleteError;

      // Reset the credentials
      const { error: updateError } = await supabase
        .from('company_api_credentials')
        .update({
          test_phase_completed_at: null,
          environment: 'test',
        })
        .eq('company_id', companyId)
        .eq('provider', 'chiron');

      if (updateError) throw updateError;

      toast.success('Testfase succesvol gereset');
      return true;
    } catch (error) {
      console.error('Error resetting test phase:', error);
      toast.error('Fout bij resetten van testfase');
      return false;
    } finally {
      setIsResetting(false);
    }
  }, []);

  return {
    getTestPhaseStatus,
    resetTestPhase,
    isLoading,
    isResetting,
  };
}
