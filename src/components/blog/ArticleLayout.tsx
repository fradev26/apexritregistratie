import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, ArrowLeft, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import ArticleCTA from "./ArticleCTA";
import KeyTakeaways from "./KeyTakeaways";
import TableOfContents from "./TableOfContents";
import { allArticles } from "@/data/blogArticles";
import RelatedArticles from "./RelatedArticles";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";

interface TocItem {
  id: string;
  titleKey: string;
  level?: 2 | 3;
}

interface ArticleLayoutProps {
  slug: string;
  titleKey: string;
  descriptionKey: string;
  category: string;
  categoryColor?: "default" | "secondary" | "destructive" | "outline";
  readingTime: number;
  publishDate: string;
  modifiedDate?: string;
  author?: string;
  keywords?: string[];
  keyTakeaways?: string[];
  tocItems?: TocItem[];
  children: ReactNode;
}

const ArticleLayout = ({
  slug,
  titleKey,
  descriptionKey,
  category,
  categoryColor = "default",
  readingTime,
  publishDate,
  modifiedDate,
  author = "APEX Tracker Team",
  keywords = [],
  keyTakeaways = [],
  tocItems = [],
  children,
}: ArticleLayoutProps) => {
  const { t } = useTranslation();

  const title = t(titleKey);
  const description = t(descriptionKey);
  const canonicalUrl = `https://apextracker.be/blog/${slug}`;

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

  // JSON-LD Article Schema
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": title,
    "description": description,
    "datePublished": publishDate,
    "dateModified": modifiedDate || publishDate,
    "author": {
      "@type": "Organization",
      "name": author,
      "url": "https://apextracker.be"
    },
    "publisher": {
      "@type": "Organization",
      "name": "APEX Tracker",
      "logo": {
        "@type": "ImageObject",
        "url": "https://apextracker.be/apex-logo.png"
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": canonicalUrl
    },
    "keywords": keywords.join(", ")
  };

  // Breadcrumb Schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://apextracker.be"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": t('navbar.knowledgeBase', 'Bronnen'),
        "item": "https://apextracker.be/blog"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": title,
        "item": canonicalUrl
      }
    ]
  };

  return (
    <>
      <Helmet>
        <title>{title} | APEX Tracker {t('navbar.knowledgeBase', 'Bronnen')}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonicalUrl} />
        <meta name="keywords" content={keywords.join(", ")} />
        
        {/* Open Graph */}
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="article:published_time" content={publishDate} />
        {modifiedDate && <meta property="article:modified_time" content={modifiedDate} />}
        
        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        
        {/* JSON-LD */}
        <script type="application/ld+json">
          {JSON.stringify(articleSchema)}
        </script>
        <script type="application/ld+json">
          {JSON.stringify(breadcrumbSchema)}
        </script>
      </Helmet>

      <div className="min-h-screen bg-background">
        <Navbar onScrollToSection={scrollToSection} />
        
        <main className="pt-20 pb-16">
          <article className="max-w-4xl mx-auto px-4 sm:px-6">
            {/* Breadcrumb */}
            <Breadcrumb className="mb-6">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to="/">Home</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to="/blog">{t('navbar.knowledgeBase', 'Bronnen')}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="truncate max-w-[200px]">{title}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            {/* Back link */}
            <Link 
              to="/blog" 
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('blog.backToOverview', 'Terug naar overzicht')}
            </Link>

            {/* Article Header */}
            <header className="mb-8">
              <Badge variant={categoryColor} className="mb-4">
                {category}
              </Badge>
              
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4 leading-tight">
                {title}
              </h1>
              
              <p className="text-lg text-muted-foreground mb-6">
                {description}
              </p>

              {/* Meta info */}
              <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground pb-6 border-b border-border">
                <span className="flex items-center gap-1">
                  <User className="w-4 h-4" />
                  {author}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {publishDate}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {readingTime} {t('blog.minRead', 'min')}
                </span>
              </div>
            </header>

            {/* Key Takeaways */}
            {keyTakeaways.length > 0 && (
              <KeyTakeaways items={keyTakeaways} />
            )}

            {/* Table of Contents */}
            {tocItems.length > 0 && (
              <TableOfContents items={tocItems} />
            )}

            {/* Article Content */}
            <div className="prose prose-lg max-w-none dark:prose-invert prose-headings:text-foreground prose-p:text-muted-foreground prose-a:text-primary prose-strong:text-foreground prose-li:text-muted-foreground">
              {children}
            </div>

            {/* Bottom CTA */}
            <ArticleCTA variant="banner" />

            {/* Related Articles */}
            <RelatedArticles currentSlug={slug} articles={allArticles} />
          </article>
        </main>

        <Footer />
      </div>
    </>
  );
};

export default ArticleLayout;
