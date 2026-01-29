import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { BookOpen, ArrowRight } from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import ArticleCard from "@/components/blog/ArticleCard";
import { Button } from "@/components/ui/button";
import { allArticles, featuredArticles } from "@/data/blogArticles";

const BlogIndexPage = () => {
  const { t } = useTranslation();

  const scrollToSection = (sectionId: string) => {
    if (sectionId === 'registration') {
      window.location.href = '/#registration';
      return;
    }
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // JSON-LD for Blog listing
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "APEX Tracker Kennisbank",
    "description": t('blog.meta.description'),
    "url": "https://apextracker.be/blog",
    "publisher": {
      "@type": "Organization",
      "name": "APEX Tracker",
      "logo": {
        "@type": "ImageObject",
        "url": "https://apextracker.be/apex-logo.png"
      }
    },
    "blogPost": allArticles.map(article => ({
      "@type": "BlogPosting",
      "headline": t(article.titleKey),
      "description": t(article.descriptionKey),
      "datePublished": article.publishDate,
      "url": `https://apextracker.be/blog/${article.slug}`
    }))
  };

  const regularArticles = allArticles.filter(article => !article.featured);

  return (
    <>
      <Helmet>
        <title>{t('blog.meta.title', 'Kennisbank - Chiron Ritregistratie Tips & Gidsen | APEX Tracker')}</title>
        <meta name="description" content={t('blog.meta.description', 'Alles over Chiron ritregistratie, taxi compliance en fleet management. Praktische tips en gidsen voor Belgische taxibedrijven.')} />
        <link rel="canonical" href="https://apextracker.be/blog" />
        <meta name="keywords" content="chiron ritregistratie, taxi compliance, fleet management, chiron wetgeving, taxi software belgie" />
        
        <meta property="og:title" content={t('blog.meta.title')} />
        <meta property="og:description" content={t('blog.meta.description')} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://apextracker.be/blog" />
        
        <script type="application/ld+json">
          {JSON.stringify(blogSchema)}
        </script>
      </Helmet>

      <div className="min-h-screen bg-background">
        <Navbar onScrollToSection={scrollToSection} />
        
        <main className="pt-20 pb-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            {/* Hero Section */}
            <header className="text-center py-12 md:py-16">
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
                <BookOpen className="w-4 h-4" />
                {t('blog.hero.badge', 'Kennisbank')}
              </div>
              
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
                {t('blog.hero.title', 'Chiron Ritregistratie Kennisbank')}
              </h1>
              
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
                {t('blog.hero.subtitle', 'Praktische tips, gidsen en best practices voor taxibedrijven. Alles wat u moet weten over Chiron compliance en efficiënt fleet management.')}
              </p>

              {/* Quick links to categories */}
              <div className="flex flex-wrap justify-center gap-2">
                {['Wetgeving', 'Compliance', 'Tips', 'Management'].map((category) => (
                  <Button key={category} variant="outline" size="sm" asChild>
                    <a href={`#${category.toLowerCase()}`}>{category}</a>
                  </Button>
                ))}
              </div>
            </header>

            {/* Featured Articles */}
            {featuredArticles.length > 0 && (
              <section className="mb-12">
                <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
                  {t('blog.sections.featured', 'Uitgelichte artikelen')}
                </h2>
                <div className="grid md:grid-cols-2 gap-6">
                  {featuredArticles.map((article) => (
                    <ArticleCard key={article.slug} {...article} />
                  ))}
                </div>
              </section>
            )}

            {/* All Articles */}
            <section className="mb-12">
              <h2 className="text-2xl font-bold text-foreground mb-6">
                {t('blog.sections.allArticles', 'Alle artikelen')}
              </h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {regularArticles.map((article) => (
                  <ArticleCard key={article.slug} {...article} />
                ))}
              </div>
            </section>

            {/* CTA Section */}
            <section className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-xl p-8 md:p-12 text-center">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
                {t('blog.cta.sectionTitle', 'Klaar om te starten?')}
              </h2>
              <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                {t('blog.cta.sectionSubtitle', 'Ontdek hoe APEX Tracker uw ritregistratie automatiseert en u compliance-vrij maakt.')}
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Button size="lg" asChild>
                  <Link to="/#registration" className="gap-2">
                    {t('blog.cta.startFree', 'Start gratis proefperiode')}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/chiron-taxi-software">
                    {t('blog.cta.learnMore', 'Meer over APEX Tracker')}
                  </Link>
                </Button>
              </div>
            </section>

            {/* Internal Links for SEO */}
            <section className="mt-12 pt-8 border-t border-border">
              <h3 className="text-lg font-semibold text-foreground mb-4">
                {t('blog.relatedPages.title', 'Gerelateerde pagina\'s')}
              </h3>
              <div className="grid md:grid-cols-4 gap-4">
                <Link to="/chiron-taxi-software" className="text-muted-foreground hover:text-primary transition-colors text-sm">
                  → Chiron Taxi Software
                </Link>
                <Link to="/chiron-ritregistratie" className="text-muted-foreground hover:text-primary transition-colors text-sm">
                  → Chiron Ritregistratie
                </Link>
                <Link to="/chiron-wetgeving" className="text-muted-foreground hover:text-primary transition-colors text-sm">
                  → Chiron Wetgeving
                </Link>
                <Link to="/chiron-boetes-taxi" className="text-muted-foreground hover:text-primary transition-colors text-sm">
                  → Chiron Boetes
                </Link>
              </div>
            </section>
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
};

export default BlogIndexPage;
