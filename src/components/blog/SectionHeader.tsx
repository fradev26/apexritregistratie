import { LucideIcon } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface SectionHeaderProps {
  icon?: LucideIcon;
  title: string;
  id: string;
}

const SectionHeader = ({ icon: Icon, title, id }: SectionHeaderProps) => {
  return (
    <div className="mt-12 mb-6">
      <Separator className="mb-8" />
      <div className="flex items-center gap-3" id={id}>
        {Icon && (
          <div className="p-2 bg-primary/10 rounded-lg">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        )}
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
      </div>
    </div>
  );
};

export default SectionHeader;
