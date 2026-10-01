import { MaskedPassNumber } from '@/components/shared/MaskedPassNumber';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Users, Pencil, Trash2, Key, RefreshCw, CheckCircle2, KeyRound } from 'lucide-react';
import { DriverFormDialog } from '../dialogs/DriverFormDialog';
import { GenerateCredentialsDialog } from '../dialogs/GenerateCredentialsDialog';
import { ChangePasswordDialog } from '../dialogs/ChangePasswordDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface PersonnelSectionProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onDriverAdded?: () => void;
}

interface Driver {
  id: string;
  name: string;
  email: string;
  bestuurderspasnummer: string | null;
  status: string;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  internal_number: string | null;
}

// Mock drivers for dev mode
const MOCK_DRIVERS: Driver[] = [
  { id: '1', name: 'Jan Janssen', email: 'jan@example.com', bestuurderspasnummer: 'BP123456', status: 'active', user_id: 'user-1', first_name: 'Jan', last_name: 'Janssen', internal_number: '1' },
  { id: '2', name: 'Piet Pieters', email: 'piet@example.com', bestuurderspasnummer: 'BP789012', status: 'active', user_id: null, first_name: 'Piet', last_name: 'Pieters', internal_number: '2' },
  { id: '3', name: 'Klaas Kansen', email: 'klaas@example.com', bestuurderspasnummer: null, status: 'draft', user_id: null, first_name: 'Klaas', last_name: 'Kansen', internal_number: null },
];

export function PersonnelSection({ companyId, hasSelectedPlan = true, onDriverAdded }: PersonnelSectionProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [drivers, setDrivers] = useState<Driver[]>(isDevMode ? MOCK_DRIVERS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [deletingDriver, setDeletingDriver] = useState<Driver | null>(null);
  const [credentialsDriver, setCredentialsDriver] = useState<Driver | null>(null);
  const [changePasswordDriver, setChangePasswordDriver] = useState<Driver | null>(null);
  const [resendingEmail, setResendingEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    try {
      const { data, error } = await supabase
        .from('drivers')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('Drivers fetch error:', error);
        toast.error(t('manager.personnel.loadError'));
      } else {
        setDrivers(data || []);
      }
    } catch (error) {
      console.error('Fetch data error:', error);
      toast.error(t('errors.generic'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDriverAdded = () => {
    fetchData();
    onDriverAdded?.();
  };

  const handleDeleteDriver = async () => {
    if (!deletingDriver) return;
    
    if (isDevMode) {
      setDrivers(prev => prev.filter(d => d.id !== deletingDriver.id));
      toast.success(t('manager.personnel.deleted'));
      setDeletingDriver(null);
      return;
    }

    // First delete any assignments for this driver
    await supabase
      .from('assignments')
      .delete()
      .eq('driver_id', deletingDriver.id);

    const { error } = await supabase
      .from('drivers')
      .delete()
      .eq('id', deletingDriver.id);

    if (error) {
      toast.error(t('manager.personnel.deleteError'));
    } else {
      toast.success(t('manager.personnel.deleted'));
      fetchData();
    }
    setDeletingDriver(null);
  };

  const handleResendEmail = async (driver: Driver) => {
    if (isDevMode) {
      toast.success(t('manager.personnel.emailResent'));
      return;
    }

    setResendingEmail(driver.id);
    try {
      const { error } = await supabase.functions.invoke('resend-driver-credentials-email', {
        body: { driverId: driver.id }
      });

      if (error) throw error;
      toast.success(t('manager.personnel.emailResent'));
    } catch {
      toast.error(t('errors.generic'));
    } finally {
      setResendingEmail(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'draft': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return t('manager.status.active');
      case 'draft': return t('manager.status.draft');
      case 'suspended': return t('manager.status.suspended');
      case 'pending_validation': return t('manager.status.pending');
      case 'expired': return t('manager.status.expired');
      default: return status;
    }
  };

  const canGenerateCredentials = (driver: Driver) => {
    return !driver.user_id && driver.status !== 'suspended' && driver.status !== 'rejected';
  };

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  if (!hasSelectedPlan) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t('manager.personnel.selectPlanFirst')}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          <span className="font-medium">{t('manager.personnel.title')}</span>
          <Badge variant="secondary">{drivers.length}</Badge>
        </div>
        <Button onClick={() => setShowAddDialog(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('manager.personnel.addDriver')}
        </Button>
      </div>

      {drivers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t('manager.personnel.noDrivers')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {drivers.map((driver) => (
            <Card key={driver.id} className="hover:border-primary/50 transition-colors">
              <CardContent className="p-4">
                <div className="flex flex-col gap-3">
                  {/* Driver info and status */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 min-w-0 flex-1">
                      <p className="font-semibold truncate">{driver.name}</p>
                      <p className="text-sm text-muted-foreground truncate">{driver.email}</p>
                      {driver.bestuurderspasnummer && (
                        <p className="text-xs text-muted-foreground">
                          <MaskedPassNumber driverId={driver.id} value={driver.bestuurderspasnummer} />
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Badge className={getStatusColor(driver.status)}>
                        {getStatusLabel(driver.status)}
                      </Badge>
                      {driver.user_id && (
                        <Badge className="bg-blue-500/20 text-blue-500">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Login
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {/* Action buttons */}
                  <div className="flex items-center justify-end gap-2 border-t pt-3">
                    {canGenerateCredentials(driver) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCredentialsDriver(driver)}
                        className="text-primary border-primary/50 hover:bg-primary/10"
                      >
                        <Key className="h-4 w-4 mr-1.5" />
                        <span className="text-xs sm:text-sm">{t('manager.personnel.createLogin')}</span>
                      </Button>
                    )}
                    {driver.user_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setChangePasswordDriver(driver)}
                        className="text-primary border-primary/50 hover:bg-primary/10"
                        title={t('manager.personnel.changePassword')}
                      >
                        <KeyRound className="h-4 w-4 mr-1.5" />
                        <span className="text-xs sm:text-sm">{t('manager.personnel.changePassword')}</span>
                      </Button>
                    )}
                    {driver.user_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResendEmail(driver)}
                        disabled={resendingEmail === driver.id}
                        title={t('manager.personnel.resendEmail')}
                      >
                        <RefreshCw className={`h-4 w-4 mr-1.5 ${resendingEmail === driver.id ? 'animate-spin' : ''}`} />
                        <span className="text-xs sm:text-sm">{t('manager.personnel.sendEmail')}</span>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingDriver(driver)}
                      title={t('common.edit')}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingDriver(driver)}
                      title={t('common.delete')}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <DriverFormDialog
        open={showAddDialog || !!editingDriver}
        onClose={() => {
          setShowAddDialog(false);
          setEditingDriver(null);
        }}
        onSuccess={() => {
          handleDriverAdded();
          setShowAddDialog(false);
          setEditingDriver(null);
        }}
        companyId={companyId}
        driver={editingDriver || undefined}
      />

      <GenerateCredentialsDialog
        open={!!credentialsDriver}
        onClose={() => setCredentialsDriver(null)}
        onSuccess={() => {
          fetchData();
          setCredentialsDriver(null);
        }}
        driver={credentialsDriver}
      />

      <ChangePasswordDialog
        open={!!changePasswordDriver}
        onClose={() => setChangePasswordDriver(null)}
        onSuccess={() => {
          fetchData();
          setChangePasswordDriver(null);
        }}
        driver={changePasswordDriver}
      />

      <AlertDialog open={!!deletingDriver} onOpenChange={() => setDeletingDriver(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('manager.personnel.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('manager.personnel.deleteWarning', { name: deletingDriver?.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteDriver} className="bg-destructive text-destructive-foreground">
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
