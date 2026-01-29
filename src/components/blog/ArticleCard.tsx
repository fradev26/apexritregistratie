import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface ArticleCardProps {
  slug: string;
  titleKey: string;
  descriptionKey: string;
  category: string;
  categoryColor?: "default" | "secondary" | "destructive" | "outline";
  readingTime: number;
  publishDate: string;
  featured?: boolean;
}

const ArticleCard = ({
  slug,
  titleKey,
  descriptionKey,
  category,
  categoryColor = "default",
  readingTime,
  publishDate,
  featured = false,
}: ArticleCardProps) => {
  const { t } = useTranslation();

  return (
    <Card className={`group hover:shadow-lg transition-all duration-300 border-border/50 ${featured ? 'md:col-span-2 bg-gradient-to-br from-primary/5 to-transparent' : ''}`}>
      <CardContent className={`p-6 ${featured ? 'md:p-8' : ''}`}>
        <div className="flex flex-col h-full">
          {/* Category Badge */}
          <div className="flex items-center gap-2 mb-3">
            <Badge variant={categoryColor} className="text-xs">
              {category}
            </Badge>
            {featured && (
              <Badge variant="outline" className="text-xs border-primary/50 text-primary">
                {t('blog.featured', 'Uitgelicht')}
              </Badge>
            )}
          </div>

          {/* Title */}
          <Link to={`/blog/${slug}`} className="group-hover:text-primary transition-colors">
            <h3 className={`font-bold text-foreground mb-2 line-clamp-2 ${featured ? 'text-xl md:text-2xl' : 'text-lg'}`}>
              {t(titleKey)}
            </h3>
          </Link>

          {/* Description */}
          <p className={`text-muted-foreground mb-4 flex-grow ${featured ? 'line-clamp-3' : 'line-clamp-2'} text-sm`}>
            {t(descriptionKey)}
          </p>

          {/* Meta info */}
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border/50">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {publishDate}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {readingTime} {t('blog.minRead', 'min')}
              </span>
            </div>
            
            <Link 
              to={`/blog/${slug}`} 
              className="flex items-center gap-1 text-primary hover:underline font-medium"
            >
              {t('blog.readMore', 'Lees meer')}
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ArticleCard;
