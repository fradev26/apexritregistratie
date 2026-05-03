/**
 * Laadt en muteert customers voor het huidige bedrijf van de chauffeur.
 * RLS dekt company-isolatie; deze hook voegt een eenvoudige client-side
 * zoekfunctie toe (naam, telefoon, email, bedrijfsnaam).
 */
import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  company_name: string | null;
  customer_type: "particulier" | "zakelijk" | "contract";
  default_pickup_address: string | null;
  default_dropoff_address: string | null;
  contract_number: string | null;
  contract_party: string | null;
}

export function useCustomers(companyId?: string) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const refetch = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("customers")
      .select(
        "id,name,phone,email,company_name,customer_type,default_pickup_address,default_dropoff_address,contract_number,contract_party",
      )
      .eq("company_id", companyId)
      .eq("is_archived", false)
      .order("name", { ascending: true })
      .limit(500);
    setCustomers((data ?? []) as Customer[]);
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.company_name?.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const create = useCallback(
    async (input: {
      name: string;
      phone?: string;
      email?: string;
      customer_type?: Customer["customer_type"];
    }): Promise<{ data: Customer | null; error: Error | null }> => {
      if (!companyId) return { data: null, error: new Error("no_company") };
      const { data, error } = await supabase
        .from("customers")
        .insert({
          company_id: companyId,
          name: input.name,
          phone: input.phone || null,
          email: input.email || null,
          customer_type: input.customer_type ?? "particulier",
        })
        .select(
          "id,name,phone,email,company_name,customer_type,default_pickup_address,default_dropoff_address,contract_number,contract_party",
        )
        .maybeSingle();
      if (error || !data) return { data: null, error: error ?? new Error("insert_failed") };
      setCustomers((prev) => [...prev, data as Customer].sort((a, b) => a.name.localeCompare(b.name)));
      return { data: data as Customer, error: null };
    },
    [companyId],
  );

  /** Find potential duplicate by normalized name + last 6 digits of phone. */
  const findDuplicate = useCallback(
    (name: string, phone?: string): Customer | null => {
      const n = name.trim().toLowerCase();
      if (!n) return null;
      const phoneDigits = (phone ?? "").replace(/\D/g, "");
      const tail = phoneDigits.slice(-6);
      return (
        customers.find((c) => {
          const sameName = c.name.trim().toLowerCase() === n;
          if (!sameName) return false;
          if (!tail) return true;
          const cTail = (c.phone ?? "").replace(/\D/g, "").slice(-6);
          return cTail === tail;
        }) ?? null
      );
    },
    [customers],
  );

  return { customers: filtered, allCustomers: customers, loading, search, setSearch, refetch, create, findDuplicate };
}
