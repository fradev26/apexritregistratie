import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface TestRide {
  ritnummer: string;
  vertrekSuccess: boolean | null;
  vertrekSentAt: string | null;
  vertrekError: string | null;
  vertrekErrorCodes: string[];
  aankomstSuccess: boolean | null;
  aankomstSentAt: string | null;
  aankomstError: string | null;
  aankomstErrorCodes: string[];
}

export interface TestPhaseProgress {
  totalMessages: number;
  successfulMessages: number;
  rides: TestRide[];
  isComplete: boolean;
  completedAt: string | null;
  hasLegacyData: boolean;
}

export interface BatchProgress {
  isRunning: boolean;
  currentRide: number;
  totalRides: number;
}

export interface TestAssets {
  vehiclePlate: string | null;
  driverLicense: string | null;
  vehicleError: string | null;
}

export function useChironTestPhase(companyId: string | undefined) {
  const [progress, setProgress] = useState<TestPhaseProgress>({
    totalMessages: 0,
    successfulMessages: 0,
    rides: [],
    isComplete: false,
    completedAt: null,
    hasLegacyData: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [batchProgress, setBatchProgress] = useState<BatchProgress>({
    isRunning: false,
    currentRide: 0,
    totalRides: 10,
  });
  const [testAssets, setTestAssets] = useState<TestAssets>({
    vehiclePlate: null,
    driverLicense: null,
    vehicleError: null,
  });
  const { toast } = useToast();

  const fetchTestRides = useCallback(async () => {
    if (!companyId) return;

    setIsLoading(true);
    try {
      // Fetch test assets (vehicle & driver)
      const { data: vehicle } = await supabase
        .from('vehicles')
        .select('nummerplaat')
        .eq('company_id', companyId)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      const { data: driver } = await supabase
        .from('drivers')
        .select('bestuurderspasnummer')
        .eq('company_id', companyId)
        .eq('status', 'active')
        .not('bestuurderspasnummer', 'is', null)
        .limit(1)
        .maybeSingle();

      setTestAssets({
        vehiclePlate: vehicle?.nummerplaat || null,
        driverLicense: driver?.bestuurderspasnummer || null,
        vehicleError: !vehicle || !driver ? 'Voeg eerst een voertuig en chauffeur toe' : null,
      });

      // Fetch test rides
      const { data: testRides, error: ridesError } = await supabase
        .from('chiron_test_rides')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: true });

      if (ridesError) throw ridesError;

      // Fetch credentials to check if test phase is complete.
      // A company can have both a 'test' and 'production' row for chiron;
      // prefer the production row (test phase completed) and fall back to test.
      const { data: credentialsList, error: credError } = await supabase
        .from('company_api_credentials')
        .select('test_phase_completed_at, environment')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .order('environment', { ascending: false }); // 'production' > 'test' alphabetically reversed

      if (credError) throw credError;

      const credentials =
        credentialsList?.find((c) => c.environment === 'production') ||
        credentialsList?.[0] ||
        null;

      // Group rides by ritnummer
      const rideMap = new Map<string, TestRide>();
      
      testRides?.forEach((ride: any) => {
        const existing = rideMap.get(ride.ritnummer) || {
          ritnummer: ride.ritnummer,
          vertrekSuccess: null,
          vertrekSentAt: null,
          vertrekError: null,
          vertrekErrorCodes: [] as string[],
          aankomstSuccess: null,
          aankomstSentAt: null,
          aankomstError: null,
          aankomstErrorCodes: [] as string[],
        };

        const codes: string[] = Array.isArray(ride.error_codes) ? ride.error_codes : [];

        if (ride.status === 'vertrek') {
          existing.vertrekSuccess = ride.success;
          existing.vertrekSentAt = ride.sent_at;
          existing.vertrekError = ride.error_message;
          existing.vertrekErrorCodes = codes;
        } else if (ride.status === 'aankomst') {
          existing.aankomstSuccess = ride.success;
          existing.aankomstSentAt = ride.sent_at;
          existing.aankomstError = ride.error_message;
          existing.aankomstErrorCodes = codes;
        }

        rideMap.set(ride.ritnummer, existing);
      });

      const rides = Array.from(rideMap.values());
      // Count UNIQUE (ritnummer, status) successful messages — retries on the same
      // ritnummer/status combination must not be double-counted toward the 20-message threshold.
      const seenSuccess = new Set<string>();
      const successfulMessages = (testRides ?? []).reduce((acc: number, r: any) => {
        if (!r.success) return acc;
        const key = `${r.ritnummer}::${r.status}`;
        if (seenSuccess.has(key)) return acc;
        seenSuccess.add(key);
        return acc + 1;
      }, 0);
      // Legacy detectie: success-rijen zonder error_codes veld zijn van vóór de r3.0-conformiteit
      const hasLegacyData = !!testRides?.some(
        (r: any) => r.success === true && r.error_codes == null,
      );

      setProgress({
        totalMessages: testRides?.length || 0,
        successfulMessages,
        rides,
        isComplete: successfulMessages >= 20,
        completedAt: credentials?.test_phase_completed_at || null,
        hasLegacyData,
      });
    } catch (error) {
      console.error('Error fetching test rides:', error);
      toast({
        title: 'Fout',
        description: 'Kon testrit gegevens niet ophalen.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [companyId, toast]);

  useEffect(() => {
    fetchTestRides();
  }, [fetchTestRides]);

  const sendTestRide = async (type: 'vertrek' | 'aankomst', ritnummer?: string) => {
    if (!companyId) return { success: false, error: 'Geen bedrijf ID' };

    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('chiron-test-ride', {
        body: {
          companyId,
          type,
          ritnummer,
        },
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: 'Succes',
          description: `Test ${type} bericht succesvol verzonden.`,
        });
        await fetchTestRides();
        return { success: true, ritnummer: data.ritnummer };
      } else {
        toast({
          title: 'Fout',
          description: data.error || 'Onbekende fout bij verzenden.',
          variant: 'destructive',
        });
        await fetchTestRides();
        return { success: false, error: data.error };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Onbekende fout';
      toast({
        title: 'Fout',
        description: errorMessage,
        variant: 'destructive',
      });
      return { success: false, error: errorMessage };
    } finally {
      setIsSending(false);
    }
  };

  const activateProduction = async () => {
    if (!companyId || progress.successfulMessages < 20) return false;

    try {
      const { error } = await supabase
        .from('company_api_credentials')
        .update({
          environment: 'production',
          test_phase_completed_at: new Date().toISOString(),
        })
        .eq('company_id', companyId)
        .eq('provider', 'chiron');

      if (error) throw error;

      toast({
        title: 'Productie Geactiveerd',
        description: 'Chiron API is nu in productie modus.',
      });

      await fetchTestRides();
      return true;
    } catch (error) {
      toast({
        title: 'Fout',
        description: 'Kon productie niet activeren.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const resetTestPhase = async () => {
    if (!companyId) return false;

    try {
      // Delete all test rides
      const { error: deleteError } = await supabase
        .from('chiron_test_rides')
        .delete()
        .eq('company_id', companyId);

      if (deleteError) throw deleteError;

      // Reset test_phase_completed_at
      const { error: updateError } = await supabase
        .from('company_api_credentials')
        .update({
          test_phase_completed_at: null,
          environment: 'test',
        })
        .eq('company_id', companyId)
        .eq('provider', 'chiron');

      if (updateError) throw updateError;

      toast({
        title: 'Testfase Gereset',
        description: 'Alle testritten zijn verwijderd.',
      });

      await fetchTestRides();
      return true;
    } catch (error) {
      toast({
        title: 'Fout',
        description: 'Kon testfase niet resetten.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const runAutomaticTest = async () => {
    if (!companyId) return { success: false, error: 'Geen bedrijf ID' };

    setBatchProgress({ isRunning: true, currentRide: 0, totalRides: 10 });

    try {
      const { data, error } = await supabase.functions.invoke('chiron-test-batch', {
        body: { companyId },
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: 'Testfase Voltooid! 🎉',
          description: `Alle ${data.successfulRides} testritten zijn succesvol verzonden.`,
        });
      } else if (data.successfulRides > 0) {
        toast({
          title: 'Gedeeltelijk Voltooid',
          description: `${data.successfulRides}/${data.totalRides} ritten succesvol. ${data.failedRides} gefaald.`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Test Gefaald',
          description: data.error || 'Geen testritten konden worden verzonden.',
          variant: 'destructive',
        });
      }

      await fetchTestRides();
      return { success: data.success, data };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Onbekende fout';
      toast({
        title: 'Fout',
        description: errorMessage,
        variant: 'destructive',
      });
      return { success: false, error: errorMessage };
    } finally {
      setBatchProgress({ isRunning: false, currentRide: 0, totalRides: 10 });
    }
  };

  return {
    progress,
    isLoading,
    isSending,
    batchProgress,
    testAssets,
    sendTestRide,
    activateProduction,
    resetTestPhase,
    runAutomaticTest,
    refetch: fetchTestRides,
  };
}
