import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type ErrorSource = 'live' | 'test' | 'both';

export interface ChironErrorEntry {
  id: string;
  source: 'live' | 'test';
  created_at: string;
  ritnummer: string;
  company_id: string | null;
  company_name: string | null;
  status: string | null;
  error_codes: string[];
  error_message: string | null;
  raw_response: unknown;
}

export interface ErrorLogFilters {
  companyId?: string | null;
  source?: ErrorSource;
  fromDate?: string | null; // ISO
  search?: string;
  errorCode?: string | null;
}

export function useAdminChironErrorLog(filters: ErrorLogFilters = {}) {
  const { companyId, source = 'both', fromDate, search, errorCode } = filters;

  return useQuery({
    queryKey: ['admin-chiron-error-log', filters],
    queryFn: async (): Promise<ChironErrorEntry[]> => {
      const entries: ChironErrorEntry[] = [];

      if (source === 'live' || source === 'both') {
        let q = supabase
          .from('rides')
          .select('id, ritnummer, chiron_status, manager_note, created_at, company_id, companies(name)')
          .eq('is_error', true)
          .order('created_at', { ascending: false })
          .limit(200);
        if (companyId) q = q.eq('company_id', companyId);
        if (fromDate) q = q.gte('created_at', fromDate);
        if (search) q = q.ilike('ritnummer', `%${search}%`);
        const { data } = await q;
        (data || []).forEach((r: any) => {
          const codes = extractCodes(r.manager_note);
          entries.push({
            id: `live:${r.id}`,
            source: 'live',
            created_at: r.created_at,
            ritnummer: r.ritnummer,
            company_id: r.company_id,
            company_name: r.companies?.name ?? null,
            status: r.chiron_status,
            error_codes: codes,
            error_message: r.manager_note,
            raw_response: null,
          });
        });
      }

      if (source === 'test' || source === 'both') {
        let q = supabase
          .from('chiron_test_rides')
          .select('id, ritnummer, status, error_message, error_codes, chiron_response, created_at, company_id, companies(name)')
          .eq('success', false)
          .order('created_at', { ascending: false })
          .limit(200);
        if (companyId) q = q.eq('company_id', companyId);
        if (fromDate) q = q.gte('created_at', fromDate);
        if (search) q = q.ilike('ritnummer', `%${search}%`);
        const { data } = await q;
        (data || []).forEach((r: any) => {
          entries.push({
            id: `test:${r.id}`,
            source: 'test',
            created_at: r.created_at,
            ritnummer: r.ritnummer,
            company_id: r.company_id,
            company_name: r.companies?.name ?? null,
            status: r.status,
            error_codes: r.error_codes ?? [],
            error_message: r.error_message,
            raw_response: r.chiron_response,
          });
        });
      }

      let result = entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (errorCode) {
        result = result.filter((e) => e.error_codes.includes(errorCode));
      }
      return result;
    },
    refetchInterval: 30_000,
  });
}

function extractCodes(note: string | null): string[] {
  if (!note) return [];
  const matches = note.match(/CH\d{3,4}/g);
  return matches ? Array.from(new Set(matches)) : [];
}
