import { ArticleCardProps } from "@/components/blog/ArticleCard";

export const allArticles: ArticleCardProps[] = [
  {
    slug: "chiron-wetgeving-belgie-2024",
    titleKey: "blog.articles.chironWetgeving.title",
    descriptionKey: "blog.articles.chironWetgeving.description",
    category: "Wetgeving",
    categoryColor: "default",
    readingTime: 8,
    publishDate: "2024-01-15",
    featured: true,
  },
  {
    slug: "automatische-ritregistratie-voordelen",
    titleKey: "blog.articles.automatischeRitregistratie.title",
    descriptionKey: "blog.articles.automatischeRitregistratie.description",
    category: "Productiviteit",
    categoryColor: "secondary",
    readingTime: 6,
    publishDate: "2024-01-20",
  },
  {
    slug: "chiron-boetes-vermijden",
    titleKey: "blog.articles.boetesVermijden.title",
    descriptionKey: "blog.articles.boetesVermijden.description",
    category: "Compliance",
    categoryColor: "destructive",
    readingTime: 7,
    publishDate: "2024-01-25",
    featured: true,
  },
  {
    slug: "fleet-management-tips",
    titleKey: "blog.articles.fleetManagement.title",
    descriptionKey: "blog.articles.fleetManagement.description",
    category: "Management",
    categoryColor: "secondary",
    readingTime: 5,
    publishDate: "2024-02-01",
  },
  {
    slug: "chiron-api-integratie-gids",
    titleKey: "blog.articles.apiIntegratie.title",
    descriptionKey: "blog.articles.apiIntegratie.description",
    category: "Technisch",
    categoryColor: "outline",
    readingTime: 10,
    publishDate: "2024-02-05",
  },
  {
    slug: "taxi-compliance-vlaanderen",
    titleKey: "blog.articles.complianceVlaanderen.title",
    descriptionKey: "blog.articles.complianceVlaanderen.description",
    category: "Compliance",
    categoryColor: "destructive",
    readingTime: 7,
    publishDate: "2024-02-10",
  },
  {
    slug: "veelgemaakte-chiron-fouten",
    titleKey: "blog.articles.veelgemaakteFouten.title",
    descriptionKey: "blog.articles.veelgemaakteFouten.description",
    category: "Tips",
    categoryColor: "default",
    readingTime: 6,
    publishDate: "2024-02-15",
  },
  {
    slug: "ritregistratie-best-practices",
    titleKey: "blog.articles.bestPractices.title",
    descriptionKey: "blog.articles.bestPractices.description",
    category: "Tips",
    categoryColor: "default",
    readingTime: 5,
    publishDate: "2024-02-20",
  },
  {
    slug: "chiron-controle-voorbereiden",
    titleKey: "blog.articles.controleVoorbereiden.title",
    descriptionKey: "blog.articles.controleVoorbereiden.description",
    category: "Compliance",
    categoryColor: "destructive",
    readingTime: 7,
    publishDate: "2024-02-25",
  },
  {
    slug: "digitalisering-taxibedrijf",
    titleKey: "blog.articles.digitalisering.title",
    descriptionKey: "blog.articles.digitalisering.description",
    category: "Strategie",
    categoryColor: "secondary",
    readingTime: 6,
    publishDate: "2024-03-01",
  },
];

export const featuredArticles = allArticles.filter(article => article.featured);

export const getArticleBySlug = (slug: string) => 
  allArticles.find(article => article.slug === slug);

export const getArticlesByCategory = (category: string) =>
  allArticles.filter(article => article.category === category);
