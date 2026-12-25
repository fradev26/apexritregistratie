import { ArrowLeft, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

interface AdminPreviewBannerProps {
  viewingAs: 'driver' | 'manager';
  companyName?: string;
}

export function AdminPreviewBanner({ viewingAs, companyName }: AdminPreviewBannerProps) {
  const navigate = useNavigate();

  const roleLabel = viewingAs === 'driver' ? 'Chauffeur' : 'Manager';

  return (
    <div className="bg-warning text-warning-foreground px-4 py-2 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Eye className="h-4 w-4" />
        <span className="text-sm font-medium">
          Admin Preview: {roleLabel} weergave
          {companyName && <span className="ml-1">- {companyName}</span>}
        </span>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="h-7 bg-warning-foreground text-warning hover:bg-warning-foreground/90"
        onClick={() => navigate('/admin')}
      >
        <ArrowLeft className="h-3 w-3 mr-1" />
        Terug naar Admin
      </Button>
    </div>
  );
}
