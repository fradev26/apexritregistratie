/**
 * Gate hook: kunnen we ritten aanmaken/starten?
 *
 * Vereist een ingevuld exploitatievergunning-nummer op het bedrijf.
 * Werkt voor managers en drivers (RLS staat company-read toe).
 */
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface State {
  loading: boolean;
  canStartRides: boolean;
  hasExploitatie: boolean;
}

export function useCanStartRides(companyId: string | undefined | null) {
  const [state, setState] = useState<State>({
    loading: true,
    canStartRides: true,
    hasExploitatie: true,
  });

  const refetch = useCallback(async () => {
    if (!companyId || companyId === "DEV_MODE") {
      setState({ loading: false, canStartRides: true, hasExploitatie: true });
      return;
    }
    const { data } = await supabase
      .from("companies")
      .select("exploitatievergunning_nummer")
      .eq("id", companyId)
      .maybeSingle();
    const has =
      !!data?.exploitatievergunning_nummer &&
      String(data.exploitatievergunning_nummer).trim() !== "";
    setState({ loading: false, canStartRides: has, hasExploitatie: has });
  }, [companyId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { ...state, refetch };
}
