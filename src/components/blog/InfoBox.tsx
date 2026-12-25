import { ReactNode } from "react";
import { Info, AlertTriangle, Lightbulb, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfoBoxProps {
  type?: "info" | "warning" | "tip" | "important";
  title?: string;
  children: ReactNode;
}

const InfoBox = ({ type = "info", title, children }: InfoBoxProps) => {
  const config = {
    info: {
      icon: Info,
      bgColor: "bg-info/10",
      borderColor: "border-info/30",
      iconColor: "text-info",
      titleColor: "text-info",
    },
    warning: {
      icon: AlertTriangle,
      bgColor: "bg-warning/10",
      borderColor: "border-warning/30",
      iconColor: "text-warning",
      titleColor: "text-warning",
    },
    tip: {
      icon: Lightbulb,
      bgColor: "bg-success/10",
      borderColor: "border-success/30",
      iconColor: "text-success",
      titleColor: "text-success",
    },
    important: {
      icon: AlertCircle,
      bgColor: "bg-destructive/10",
      borderColor: "border-destructive/30",
      iconColor: "text-destructive",
      titleColor: "text-destructive",
    },
  };

  const { icon: Icon, bgColor, borderColor, iconColor, titleColor } = config[type];

  return (
    <div className={cn("my-6 p-4 rounded-lg border", bgColor, borderColor)}>
      <div className="flex gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <Icon className={cn("w-5 h-5", iconColor)} />
        </div>
        <div className="flex-1 min-w-0">
          {title && (
            <h4 className={cn("font-semibold mb-1", titleColor)}>{title}</h4>
          )}
          <div className="text-sm text-muted-foreground prose-p:m-0 prose-ul:m-0 prose-li:m-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InfoBox;
