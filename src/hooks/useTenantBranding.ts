/**
 * useTenantBranding — manager-side query/upsert voor tenant_branding rij.
 */
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { BrandingPreset } from "@/lib/brandingPresets";

export interface TenantBranding {
  company_id: string;
  color_preset: BrandingPreset;
  custom_colors: Record<string, string> | null;
  logo_url: string | null;
}

const DEFAULT: Omit<TenantBranding, "company_id"> = {
  color_preset: "default",
  custom_colors: null,
  logo_url: null,
};

export function useTenantBranding(companyId: string | null) {
  const [branding, setBranding] = useState<TenantBranding | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    const { data } = await supabase
      .from("tenant_branding")
      .select("company_id, color_preset, custom_colors, logo_url")
      .eq("company_id", companyId)
      .maybeSingle();
    setBranding(
      (data as TenantBranding | null) ?? { company_id: companyId, ...DEFAULT },
    );
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    if (companyId) reload();
  }, [companyId, reload]);

  const save = useCallback(
    async (patch: Partial<Omit<TenantBranding, "company_id">>) => {
      if (!companyId) return { error: new Error("missing_company_id") };
      const next: TenantBranding = {
        company_id: companyId,
        color_preset: patch.color_preset ?? branding?.color_preset ?? "default",
        custom_colors:
          patch.custom_colors !== undefined
            ? patch.custom_colors
            : branding?.custom_colors ?? null,
        logo_url:
          patch.logo_url !== undefined ? patch.logo_url : branding?.logo_url ?? null,
      };
      const { error } = await supabase
        .from("tenant_branding")
        .upsert(next, { onConflict: "company_id" });
      if (!error) setBranding(next);
      return { error };
    },
    [companyId, branding],
  );

  return { branding, loading, save, reload };
}
