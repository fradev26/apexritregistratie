import { useTranslation } from "react-i18next";
import { List } from "lucide-react";

interface TocItem {
  id: string;
  titleKey: string;
  level?: 2 | 3;
}

interface TableOfContentsProps {
  items: TocItem[];
}

const TableOfContents = ({ items }: TableOfContentsProps) => {
  const { t } = useTranslation();

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offset = 100; // Account for fixed navbar
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - offset;
      
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  return (
    <nav className="my-8 p-4 bg-muted/30 rounded-lg border border-border/50">
      <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-foreground">
        <List className="w-4 h-4" />
        {t('blog.toc.title', 'In dit artikel')}
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              onClick={() => scrollToSection(item.id)}
              className={`text-sm text-muted-foreground hover:text-primary transition-colors text-left ${
                item.level === 3 ? 'pl-4' : ''
              }`}
            >
              {t(item.titleKey)}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default TableOfContents;
