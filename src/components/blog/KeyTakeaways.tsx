import { Lightbulb } from "lucide-react";
import { useTranslation } from "react-i18next";

interface KeyTakeawaysProps {
  items: string[];
}

const KeyTakeaways = ({ items }: KeyTakeawaysProps) => {
  const { t } = useTranslation();

  if (!items || items.length === 0) return null;

  return (
    <div className="my-8 p-6 bg-primary/5 border border-primary/20 rounded-xl">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Lightbulb className="w-5 h-5 text-primary" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">
          {t('blog.keyTakeaways.title', 'Key Takeaways')}
        </h2>
      </div>
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center text-xs font-medium text-primary">
              {index + 1}
            </span>
            <span className="text-foreground">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default KeyTakeaways;
