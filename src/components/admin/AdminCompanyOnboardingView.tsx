import { X, Eye } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ManagerLayout } from '@/components/manager/ManagerLayout';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface Company {
  id: string;
  name: string;
}

interface AdminCompanyOnboardingViewProps {
  company: Company;
  open: boolean;
  onClose: () => void;
}

export function AdminCompanyOnboardingView({ company, open, onClose }: AdminCompanyOnboardingViewProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-[100vw] w-full h-[100vh] p-0 gap-0">
        <VisuallyHidden>
          <DialogTitle>Onboarding Preview - {company.name}</DialogTitle>
        </VisuallyHidden>
        
        {/* Admin Preview Banner */}
        <div className="bg-warning text-warning-foreground px-4 py-2 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            <span className="text-sm font-medium">
              Admin Preview: Onboarding weergave - {company.name}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 bg-warning text-warning-foreground hover:bg-warning"
            onClick={onClose}
          >
            <X className="h-3 w-3 mr-1" />
            Sluiten
          </Button>
        </div>

        {/* Manager Layout in Preview Mode */}
        <div className="flex-1 overflow-auto">
          <ManagerLayout 
            companyId={company.id} 
            onLogout={onClose}
            isAdminPreview={true}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
