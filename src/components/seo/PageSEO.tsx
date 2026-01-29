import { Helmet } from 'react-helmet-async';

interface HreflangLink {
  lang: string;
  url: string;
}

interface PageSEOProps {
  title: string;
  description: string;
  canonical: string;
  type?: 'website' | 'article';
  image?: string;
  noindex?: boolean;
  nofollow?: boolean;
  hreflangs?: HreflangLink[];
  publishedTime?: string;
  modifiedTime?: string;
}

const BASE_URL = 'https://apextracker.be';
const DEFAULT_IMAGE = `${BASE_URL}/apex-logo.png`;

export function PageSEO({
  title,
  description,
  canonical,
  type = 'website',
  image = DEFAULT_IMAGE,
  noindex = false,
  nofollow = false,
  hreflangs,
  publishedTime,
  modifiedTime,
}: PageSEOProps) {
  // Ensure canonical URL is absolute
  const absoluteCanonical = canonical.startsWith('http') ? canonical : `${BASE_URL}${canonical}`;
  const absoluteImage = image.startsWith('http') ? image : `${BASE_URL}${image}`;

  // Generate default hreflangs if not provided
  const defaultHreflangs: HreflangLink[] = hreflangs || [
    { lang: 'nl', url: absoluteCanonical },
    { lang: 'fr', url: `${absoluteCanonical}${absoluteCanonical.includes('?') ? '&' : '?'}lang=fr` },
    { lang: 'en', url: `${absoluteCanonical}${absoluteCanonical.includes('?') ? '&' : '?'}lang=en` },
    { lang: 'x-default', url: absoluteCanonical },
  ];

  // Build robots directive
  const robotsDirective = [
    noindex ? 'noindex' : 'index',
    nofollow ? 'nofollow' : 'follow',
  ].join(', ');

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={absoluteCanonical} />
      <meta name="robots" content={robotsDirective} />

      {/* Open Graph */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={absoluteCanonical} />
      <meta property="og:image" content={absoluteImage} />
      <meta property="og:site_name" content="APEX Tracker" />
      <meta property="og:locale" content="nl_BE" />
      <meta property="og:locale:alternate" content="fr_BE" />
      <meta property="og:locale:alternate" content="en_US" />

      {/* Article specific */}
      {type === 'article' && publishedTime && (
        <meta property="article:published_time" content={publishedTime} />
      )}
      {type === 'article' && modifiedTime && (
        <meta property="article:modified_time" content={modifiedTime} />
      )}

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={absoluteImage} />

      {/* Hreflang tags for multilingual support */}
      {!noindex && defaultHreflangs.map((link) => (
        <link key={link.lang} rel="alternate" hrefLang={link.lang} href={link.url} />
      ))}
    </Helmet>
  );
}

export default PageSEO;
