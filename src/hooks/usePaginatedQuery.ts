import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface PaginationState {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

interface UsePaginatedQueryOptions<T> {
  tableName: string;
  select?: string;
  filters?: Record<string, any>;
  orderBy?: { column: string; ascending?: boolean };
  pageSize?: number;
  enabled?: boolean;
}

interface UsePaginatedQueryResult<T> {
  data: T[];
  isLoading: boolean;
  error: string | null;
  pagination: PaginationState;
  goToPage: (page: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  refresh: () => void;
  setPageSize: (size: number) => void;
}

/**
 * Custom hook for paginated Supabase queries with caching
 * Handles the 1000-row limit by implementing proper pagination
 */
export function usePaginatedQuery<T = any>({
  tableName,
  select = '*',
  filters = {},
  orderBy = { column: 'created_at', ascending: false },
  pageSize: initialPageSize = 25,
  enabled = true,
}: UsePaginatedQueryOptions<T>): UsePaginatedQueryResult<T> {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    pageSize: initialPageSize,
    totalCount: 0,
    totalPages: 0,
  });

  // Cache for already-fetched pages
  const cacheRef = useRef<Map<number, T[]>>(new Map());
  const filtersKey = JSON.stringify(filters);

  // Clear cache when filters change
  useEffect(() => {
    cacheRef.current.clear();
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [filtersKey]);

  const fetchPage = useCallback(async (page: number) => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    // Check cache first
    const cachedData = cacheRef.current.get(page);
    if (cachedData) {
      setData(cachedData);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Calculate range
      const from = (page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      // Build query using generic approach to avoid TS type recursion issues
      let query = supabase
        .from(tableName as any)
        .select(select, { count: 'exact' }) as any;

      // Apply filters
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (typeof value === 'object' && 'eq' in value) {
            query = query.eq(key, value.eq);
          } else if (typeof value === 'object' && 'in' in value) {
            query = query.in(key, value.in);
          } else if (typeof value === 'object' && 'gte' in value) {
            query = query.gte(key, value.gte);
          } else if (typeof value === 'object' && 'lte' in value) {
            query = query.lte(key, value.lte);
          } else if (typeof value === 'object' && 'ilike' in value) {
            query = query.ilike(key, value.ilike);
          } else {
            query = query.eq(key, value);
          }
        }
      });

      // Apply ordering and range
      query = query
        .order(orderBy.column, { ascending: orderBy.ascending ?? false })
        .range(from, to);

      const { data: result, error: queryError, count } = await query;

      if (queryError) {
        throw queryError;
      }

      const totalCount = count || 0;
      const totalPages = Math.ceil(totalCount / pagination.pageSize);

      // Cache the result
      cacheRef.current.set(page, result as T[]);

      setData(result as T[]);
      setPagination(prev => ({
        ...prev,
        page,
        totalCount,
        totalPages,
      }));
    } catch (err) {
      console.error('[usePaginatedQuery] Error:', err);
      setError(err instanceof Error ? err.message : 'Onbekende fout');
    } finally {
      setIsLoading(false);
    }
  }, [tableName, select, filtersKey, orderBy.column, orderBy.ascending, pagination.pageSize, enabled]);

  // Fetch initial page
  useEffect(() => {
    fetchPage(pagination.page);
  }, [fetchPage, pagination.page]);

  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= pagination.totalPages) {
      setPagination(prev => ({ ...prev, page }));
    }
  }, [pagination.totalPages]);

  const nextPage = useCallback(() => {
    if (pagination.page < pagination.totalPages) {
      goToPage(pagination.page + 1);
    }
  }, [pagination.page, pagination.totalPages, goToPage]);

  const previousPage = useCallback(() => {
    if (pagination.page > 1) {
      goToPage(pagination.page - 1);
    }
  }, [pagination.page, goToPage]);

  const refresh = useCallback(() => {
    cacheRef.current.clear();
    fetchPage(pagination.page);
  }, [fetchPage, pagination.page]);

  const setPageSize = useCallback((size: number) => {
    cacheRef.current.clear();
    setPagination(prev => ({
      ...prev,
      pageSize: size,
      page: 1,
    }));
  }, []);

  return {
    data,
    isLoading,
    error,
    pagination,
    goToPage,
    nextPage,
    previousPage,
    refresh,
    setPageSize,
  };
}

/**
 * Pagination controls component props
 */
export interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  isLoading?: boolean;
}
