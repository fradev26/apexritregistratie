import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface Testimonial {
  id: string;
  quote_nl: string;
  quote_en: string;
  quote_fr: string;
  company_name: string;
  location: string;
  role: string;
  source: string | null;
  external_url: string | null;
  rating: number | null;
  is_visible: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface TestimonialInput {
  quote_nl: string;
  quote_en: string;
  quote_fr: string;
  company_name: string;
  location: string;
  role: string;
  source?: string;
  external_url?: string;
  rating?: number | null;
  is_visible?: boolean;
  display_order?: number;
}

export interface SiteSetting {
  id: string;
  key: string;
  value: Record<string, unknown>;
  updated_at: string;
  updated_by: string | null;
}

export function useAdminTestimonials() {
  const queryClient = useQueryClient();

  // Fetch all testimonials (admin can see all, including hidden)
  const testimonialsQuery = useQuery({
    queryKey: ['admin-testimonials'],
    queryFn: async (): Promise<Testimonial[]> => {
      const { data, error } = await supabase
        .from('testimonials')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      return (data as Testimonial[]) || [];
    },
  });

  // Fetch testimonials visibility setting
  const visibilityQuery = useQuery({
    queryKey: ['testimonials-visibility'],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'testimonials_visible')
        .single();

      if (error) {
        if (error.code === 'PGRST116') return true; // Not found, default to visible
        throw error;
      }
      return (data?.value as { enabled?: boolean })?.enabled ?? true;
    },
  });

  // Add testimonial
  const addMutation = useMutation({
    mutationFn: async (input: TestimonialInput) => {
      // Get max display_order
      const { data: maxData } = await supabase
        .from('testimonials')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1);
      
      const maxOrder = maxData?.[0]?.display_order ?? 0;

      const { data, error } = await supabase
        .from('testimonials')
        .insert({
          ...input,
          display_order: input.display_order ?? maxOrder + 1,
          is_visible: input.is_visible ?? true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
      toast.success('Recensie toegevoegd');
    },
    onError: (error) => {
      console.error('Error adding testimonial:', error);
      toast.error('Fout bij toevoegen recensie');
    },
  });

  // Update testimonial
  const updateMutation = useMutation({
    mutationFn: async ({ id, ...input }: Partial<TestimonialInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('testimonials')
        .update(input)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
      toast.success('Recensie bijgewerkt');
    },
    onError: (error) => {
      console.error('Error updating testimonial:', error);
      toast.error('Fout bij bijwerken recensie');
    },
  });

  // Delete testimonial
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('testimonials')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
      toast.success('Recensie verwijderd');
    },
    onError: (error) => {
      console.error('Error deleting testimonial:', error);
      toast.error('Fout bij verwijderen recensie');
    },
  });

  // Toggle visibility
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, is_visible }: { id: string; is_visible: boolean }) => {
      const { error } = await supabase
        .from('testimonials')
        .update({ is_visible })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
    },
    onError: (error) => {
      console.error('Error toggling visibility:', error);
      toast.error('Fout bij wijzigen zichtbaarheid');
    },
  });

  // Update display order (for drag and drop)
  const updateOrderMutation = useMutation({
    mutationFn: async (updates: { id: string; display_order: number }[]) => {
      // Update each testimonial's order
      for (const update of updates) {
        const { error } = await supabase
          .from('testimonials')
          .update({ display_order: update.display_order })
          .eq('id', update.id);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
    },
    onError: (error) => {
      console.error('Error updating order:', error);
      toast.error('Fout bij wijzigen volgorde');
    },
  });

  // Toggle master visibility setting
  const toggleMasterVisibilityMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data: existing } = await supabase
        .from('site_settings')
        .select('id')
        .eq('key', 'testimonials_visible')
        .single();

      if (existing) {
        const { error } = await supabase
          .from('site_settings')
          .update({ value: { enabled } })
          .eq('key', 'testimonials_visible');
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('site_settings')
          .insert({ key: 'testimonials_visible', value: { enabled } });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials-visibility'] });
      queryClient.invalidateQueries({ queryKey: ['public-testimonials'] });
      toast.success('Zichtbaarheid bijgewerkt');
    },
    onError: (error) => {
      console.error('Error toggling master visibility:', error);
      toast.error('Fout bij wijzigen zichtbaarheid');
    },
  });

  // Save review platform setting
  const saveReviewPlatformMutation = useMutation({
    mutationFn: async (platformConfig: { platform: string; config: string }) => {
      const { data: existing } = await supabase
        .from('site_settings')
        .select('id')
        .eq('key', 'review_platform')
        .single();

      if (existing) {
        const { error } = await supabase
          .from('site_settings')
          .update({ value: platformConfig })
          .eq('key', 'review_platform');
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('site_settings')
          .insert({ key: 'review_platform', value: platformConfig });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['review-platform'] });
      toast.success('Platform configuratie opgeslagen');
    },
    onError: (error) => {
      console.error('Error saving review platform:', error);
      toast.error('Fout bij opslaan platform configuratie');
    },
  });

  // Fetch review platform setting
  const reviewPlatformQuery = useQuery({
    queryKey: ['review-platform'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'review_platform')
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }
      return data?.value as { platform: string; config: string } | null;
    },
  });

  return {
    testimonials: testimonialsQuery.data || [],
    isLoading: testimonialsQuery.isLoading,
    isVisible: visibilityQuery.data ?? true,
    reviewPlatform: reviewPlatformQuery.data,
    addTestimonial: addMutation.mutateAsync,
    updateTestimonial: updateMutation.mutateAsync,
    deleteTestimonial: deleteMutation.mutateAsync,
    toggleVisibility: toggleVisibilityMutation.mutateAsync,
    updateOrder: updateOrderMutation.mutateAsync,
    toggleMasterVisibility: toggleMasterVisibilityMutation.mutateAsync,
    saveReviewPlatform: saveReviewPlatformMutation.mutateAsync,
    isAdding: addMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
