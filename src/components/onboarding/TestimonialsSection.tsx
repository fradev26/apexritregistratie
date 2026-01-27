import { useState, useRef } from "react";
import { Quote, User, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTestimonials, PublicTestimonial } from "@/hooks/useTestimonials";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewsSchema } from "@/components/seo/JsonLd";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FallbackTestimonial {
  quote: string;
  company: string;
  location: string;
  role: string;
}

const TestimonialsSection = () => {
  const { t } = useTranslation();
  const { testimonials, isLoading, isVisible, isEmpty } = useTestimonials();
  const isMobile = useIsMobile();
  const [activeIndex, setActiveIndex] = useState(0);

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
      <section className="px-4 sm:px-6 py-16 md:py-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12 md:mb-16">
            <Skeleton className="h-8 md:h-10 w-48 md:w-64 mx-auto mb-4" />
            <Skeleton className="h-5 md:h-6 w-72 md:w-96 mx-auto" />
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 md:h-48 rounded-xl" />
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

  const navigateTestimonial = (direction: 'left' | 'right') => {
    const newIndex = direction === 'left'
      ? Math.max(0, activeIndex - 1)
      : Math.min(normalizedTestimonials.length - 1, activeIndex + 1);
    setActiveIndex(newIndex);
  };

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24">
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
        <div className="text-center mb-10 md:mb-16">
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3 md:mb-4">
            {t('testimonials.title')}
          </h2>
          <p className="text-sm md:text-base lg:text-lg text-muted-foreground">
            {t('testimonials.subtitle')}
          </p>
        </div>

        {/* Testimonials - Mobile: Carousel / Desktop: Grid */}
        {isMobile ? (
          // Mobile: Single testimonial with navigation
          <div className="relative">
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateTestimonial('left')}
                disabled={activeIndex === 0}
                className="h-10 w-10"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div className="flex gap-1">
                {normalizedTestimonials.map((_, idx) => (
                  <div 
                    key={idx}
                    className={cn(
                      "w-2 h-2 rounded-full transition-colors",
                      idx === activeIndex ? "bg-primary" : "bg-muted"
                    )}
                  />
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateTestimonial('right')}
                disabled={activeIndex === normalizedTestimonials.length - 1}
                className="h-10 w-10"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>

            {normalizedTestimonials[activeIndex] && (
              <TestimonialCard 
                testimonial={normalizedTestimonials[activeIndex]} 
                getSourceLabel={getSourceLabel}
              />
            )}
          </div>
        ) : (
          // Desktop: Grid
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {normalizedTestimonials.map((testimonial) => (
              <TestimonialCard 
                key={testimonial.id} 
                testimonial={testimonial}
                getSourceLabel={getSourceLabel}
              />
            ))}
          </div>
        )}

        {/* Trust Note */}
        <p className="text-center text-xs md:text-sm text-muted-foreground mt-6 md:mt-8">
          {t('testimonials.privacyNote')}
        </p>
      </div>
    </section>
  );
};

// Extracted testimonial card component
interface TestimonialCardProps {
  testimonial: {
    id: string;
    quote: string;
    company: string;
    location: string;
    role: string;
    rating: number | null;
    source: string | null;
  };
  getSourceLabel: (source: string | null) => string | null;
}

const TestimonialCard = ({ testimonial, getSourceLabel }: TestimonialCardProps) => {
  const sourceLabel = getSourceLabel(testimonial.source);

  return (
    <div className="p-5 md:p-6 bg-card rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow">
      {/* Header with quote icon and optional source badge */}
      <div className="flex items-start justify-between mb-3 md:mb-4">
        <Quote className="w-6 h-6 md:w-8 md:h-8 text-primary/30" />
        {sourceLabel && (
          <Badge variant="secondary" className="text-xs">
            {sourceLabel}
          </Badge>
        )}
      </div>
      
      {/* Rating if available */}
      {testimonial.rating !== null && testimonial.rating > 0 && (
        <div className="flex items-center gap-0.5 mb-2 md:mb-3">
          {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={cn(
                  "h-3.5 w-3.5 md:h-4 md:w-4",
                  i < testimonial.rating!
                    ? 'fill-yellow-400 text-yellow-400'
                    : 'text-muted-foreground/30'
                )}
            />
          ))}
        </div>
      )}
      
      {/* Quote Text */}
      <p className="text-sm md:text-base text-foreground mb-4 md:mb-6 leading-relaxed">
        "{testimonial.quote}"
      </p>
      
      {/* Author */}
      <div className="flex items-center gap-3 pt-3 md:pt-4 border-t border-border/50">
        <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-muted flex items-center justify-center">
          <User className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-xs md:text-sm font-medium text-foreground">
            {testimonial.company}
          </p>
          <p className="text-xs text-muted-foreground">
            {testimonial.role} • {testimonial.location}
          </p>
        </div>
      </div>
    </div>
  );
};

export default TestimonialsSection;
