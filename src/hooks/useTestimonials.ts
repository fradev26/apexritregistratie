import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from 'react-i18next';

export interface PublicTestimonial {
  id: string;
  quote: string;
  company: string;
  location: string;
  role: string;
  rating: number | null;
  source: string | null;
}

export function useTestimonials() {
  const { i18n } = useTranslation();
  const currentLang = i18n.language?.split('-')[0] || 'nl';

  // Fetch visibility setting
  const visibilityQuery = useQuery({
    queryKey: ['public-testimonials-visibility'],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'testimonials_visible')
        .single();

      if (error) {
        if (error.code === 'PGRST116') return true; // Not found, default to visible
        console.error('Error fetching visibility:', error);
        return true;
      }
      return (data?.value as { enabled?: boolean })?.enabled ?? true;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch testimonials
  const testimonialsQuery = useQuery({
    queryKey: ['public-testimonials', currentLang],
    queryFn: async (): Promise<PublicTestimonial[]> => {
      const { data, error } = await supabase
        .from('testimonials')
        .select('id, quote_nl, quote_en, quote_fr, company_name, location, role, rating, source')
        .eq('is_visible', true)
        .order('display_order', { ascending: true });

      if (error) {
        console.error('Error fetching testimonials:', error);
        return [];
      }

      if (!data || data.length === 0) {
        return [];
      }

      // Map to current language
      return data.map((t) => {
        let quote = t.quote_nl;
        if (currentLang === 'en') quote = t.quote_en;
        if (currentLang === 'fr') quote = t.quote_fr;

        return {
          id: t.id,
          quote,
          company: t.company_name,
          location: t.location,
          role: t.role,
          rating: t.rating,
          source: t.source,
        };
      });
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Only show section if visibility is confirmed true (not during loading)
  const isVisible = visibilityQuery.isSuccess ? visibilityQuery.data : false;

  return {
    testimonials: testimonialsQuery.data || [],
    isLoading: testimonialsQuery.isLoading || visibilityQuery.isLoading,
    isVisible,
    isEmpty: !testimonialsQuery.isLoading && (testimonialsQuery.data?.length ?? 0) === 0,
  };
}
