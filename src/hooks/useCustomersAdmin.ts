/**
 * Manager-CRM hook: volledige CRUD op customers met archief-flag,
 * filters per type/status en realtime refetch.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CustomerType = "particulier" | "zakelijk" | "contract";

export interface CustomerFull {
  id: string;
  company_id: string;
  name: string;
  customer_type: CustomerType;
  phone: string | null;
  email: string | null;
  notes: string | null;
  default_pickup_address: string | null;
  default_dropoff_address: string | null;
  company_name: string | null;
  btw_number: string | null;
  invoice_address: string | null;
  contract_number: string | null;
  contract_party: string | null;
  chiron_contract_registered: boolean;
  contract_valid_from: string | null;
  contract_valid_until: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerInput {
  name: string;
  customer_type: CustomerType;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  default_pickup_address?: string | null;
  default_dropoff_address?: string | null;
  company_name?: string | null;
  btw_number?: string | null;
  invoice_address?: string | null;
  contract_number?: string | null;
  contract_party?: string | null;
  chiron_contract_registered?: boolean;
  contract_valid_from?: string | null;
  contract_valid_until?: string | null;
}

const COLUMNS =
  "id,company_id,name,customer_type,phone,email,notes,default_pickup_address,default_dropoff_address,company_name,btw_number,invoice_address,contract_number,contract_party,chiron_contract_registered,contract_valid_from,contract_valid_until,is_archived,created_at,updated_at";

export function useCustomersAdmin(companyId?: string) {
  const [customers, setCustomers] = useState<CustomerFull[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<CustomerType | "all">("all");
  const [showArchived, setShowArchived] = useState(false);

  const refetch = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("customers")
      .select(COLUMNS)
      .eq("company_id", companyId)
      .order("name", { ascending: true })
      .limit(1000);
    setCustomers((data ?? []) as CustomerFull[]);
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (!showArchived && c.is_archived) return false;
      if (showArchived && !c.is_archived) return false;
      if (typeFilter !== "all" && c.customer_type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.company_name?.toLowerCase().includes(q) ||
        c.contract_number?.toLowerCase().includes(q)
      );
    });
  }, [customers, search, typeFilter, showArchived]);

  const stats = useMemo(() => {
    const active = customers.filter((c) => !c.is_archived);
    return {
      total: active.length,
      particulier: active.filter((c) => c.customer_type === "particulier").length,
      zakelijk: active.filter((c) => c.customer_type === "zakelijk").length,
      contract: active.filter((c) => c.customer_type === "contract").length,
      archived: customers.filter((c) => c.is_archived).length,
    };
  }, [customers]);

  const create = useCallback(
    async (input: CustomerInput): Promise<CustomerFull | null> => {
      if (!companyId) return null;
      const { data, error } = await supabase
        .from("customers")
        .insert({ ...input, company_id: companyId })
        .select(COLUMNS)
        .maybeSingle();
      if (error || !data) return null;
      await refetch();
      return data as CustomerFull;
    },
    [companyId, refetch],
  );

  const update = useCallback(
    async (id: string, patch: Partial<CustomerInput>): Promise<boolean> => {
      const { error } = await supabase.from("customers").update(patch).eq("id", id);
      if (error) return false;
      await refetch();
      return true;
    },
    [refetch],
  );

  const archive = useCallback(
    async (id: string, archived: boolean): Promise<boolean> => {
      const { error } = await supabase
        .from("customers")
        .update({ is_archived: archived })
        .eq("id", id);
      if (error) return false;
      await refetch();
      return true;
    },
    [refetch],
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await supabase.from("customers").delete().eq("id", id);
      if (error) return false;
      await refetch();
      return true;
    },
    [refetch],
  );

  return {
    customers: filtered,
    allCustomers: customers,
    loading,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    showArchived,
    setShowArchived,
    stats,
    refetch,
    create,
    update,
    archive,
    remove,
  };
}
