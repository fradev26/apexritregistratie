import { Quote, User, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTestimonials, PublicTestimonial } from "@/hooks/useTestimonials";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewsSchema } from "@/components/seo/JsonLd";

interface FallbackTestimonial {
  quote: string;
  company: string;
  location: string;
  role: string;
}

const TestimonialsSection = () => {
  const { t } = useTranslation();
  const { testimonials, isLoading, isVisible, isEmpty } = useTestimonials();

  // Don't render if section is disabled or empty
  if (!isVisible) {
    return null;
  }

  // Fallback to i18n if database is empty
  const fallbackTestimonials: FallbackTestimonial[] | null = isEmpty
    ? (t('testimonials.items', { returnObjects: true }) as FallbackTestimonial[])
    : null;

  if (isLoading) {
    return (
      <section className="px-6 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <Skeleton className="h-10 w-64 mx-auto mb-4" />
            <Skeleton className="h-6 w-96 mx-auto" />
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  const getSourceLabel = (source: string | null) => {
    switch (source) {
      case 'google':
        return 'Google';
      case 'trustpilot':
        return 'Trustpilot';
      default:
        return null;
    }
  };

  // Normalize data to a common format
  const normalizedTestimonials = fallbackTestimonials
    ? fallbackTestimonials.map((t, index) => ({
        id: `fallback-${index}`,
        quote: t.quote,
        company: t.company,
        location: t.location,
        role: t.role,
        rating: null as number | null,
        source: null as string | null,
      }))
    : testimonials;

  // Prepare reviews data for structured data
  const reviewsForSchema = normalizedTestimonials.map((t) => ({
    author: t.company,
    reviewBody: t.quote,
    reviewRating: t.rating,
  }));

  return (
    <section className="px-6 py-24">
      {/* Structured Data for Reviews */}
      <ReviewsSchema
        reviews={reviewsForSchema}
        itemReviewed={{
          name: 'APEX Tracker',
          description: 'Chiron ritregistratie app voor taxibedrijven in België',
          url: 'https://apexritregistratie.lovable.app',
        }}
      />

      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            {t('testimonials.title')}
          </h2>
          <p className="text-muted-foreground text-lg">
            {t('testimonials.subtitle')}
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {normalizedTestimonials.map((testimonial) => {
            const sourceLabel = getSourceLabel(testimonial.source);

            return (
              <div 
                key={testimonial.id} 
                className="p-6 bg-card rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow"
              >
                {/* Header with quote icon and optional source badge */}
                <div className="flex items-start justify-between mb-4">
                  <Quote className="w-8 h-8 text-primary/30" />
                  {sourceLabel && (
                    <Badge variant="secondary" className="text-xs">
                      {sourceLabel}
                    </Badge>
                  )}
                </div>
                
                {/* Rating if available */}
                {testimonial.rating !== null && testimonial.rating > 0 && (
                  <div className="flex items-center gap-0.5 mb-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < testimonial.rating!
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-muted-foreground/30'
                        }`}
                      />
                    ))}
                  </div>
                )}
                
                {/* Quote Text */}
                <p className="text-foreground mb-6 leading-relaxed">
                  "{testimonial.quote}"
                </p>
                
                {/* Author */}
                <div className="flex items-center gap-3 pt-4 border-t border-border/50">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <User className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {testimonial.company}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {testimonial.role} • {testimonial.location}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Trust Note */}
        <p className="text-center text-sm text-muted-foreground mt-8">
          {t('testimonials.privacyNote')}
        </p>
      </div>
    </section>
  );
};

export default TestimonialsSection;
