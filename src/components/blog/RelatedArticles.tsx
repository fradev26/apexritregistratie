import { useTranslation } from "react-i18next";
import ArticleCard, { ArticleCardProps } from "./ArticleCard";

interface RelatedArticlesProps {
  currentSlug: string;
  articles: ArticleCardProps[];
  maxArticles?: number;
}

const RelatedArticles = ({ currentSlug, articles, maxArticles = 3 }: RelatedArticlesProps) => {
  const { t } = useTranslation();

  // Filter out current article and limit
  const relatedArticles = articles
    .filter(article => article.slug !== currentSlug)
    .slice(0, maxArticles);

  if (relatedArticles.length === 0) return null;

  return (
    <section className="my-12 pt-8 border-t border-border">
      <h2 className="text-2xl font-bold text-foreground mb-6">
        {t('blog.related.title', 'Gerelateerde artikelen')}
      </h2>
      <div className="grid md:grid-cols-3 gap-6">
        {relatedArticles.map((article) => (
          <ArticleCard key={article.slug} {...article} />
        ))}
      </div>
    </section>
  );
};

export default RelatedArticles;
