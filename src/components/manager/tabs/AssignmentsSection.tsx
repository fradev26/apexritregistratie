import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Link2, X } from 'lucide-react';
import { AssignmentFormDialog } from '../dialogs/AssignmentFormDialog';

interface AssignmentsSectionProps {
  companyId: string;
  onAssignmentAdded?: () => void;
}

interface Assignment {
  id: string;
  driver_id: string;
  vehicle_id: string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  drivers: { name: string } | null;
  vehicles: { nummerplaat: string } | null;
}

// Mock assignments for dev mode
const MOCK_ASSIGNMENTS: Assignment[] = [
  { id: '1', driver_id: '1', vehicle_id: '1', start_date: '2025-01-01', end_date: null, is_active: true, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' } },
  { id: '2', driver_id: '2', vehicle_id: '2', start_date: '2025-01-10', end_date: null, is_active: true, drivers: { name: 'Piet Pieters' }, vehicles: { nummerplaat: '1-DEF-456' } },
  { id: '3', driver_id: '3', vehicle_id: '3', start_date: '2024-06-01', end_date: '2024-12-31', is_active: false, drivers: { name: 'Klaas Kansen' }, vehicles: { nummerplaat: '1-GHI-789' } },
];

export function AssignmentsSection({ companyId, onAssignmentAdded }: AssignmentsSectionProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [assignments, setAssignments] = useState<Assignment[]>(isDevMode ? MOCK_ASSIGNMENTS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchAssignments();
    }
  }, [companyId, isDevMode]);

  const fetchAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('assignments')
        .select(`
          *,
          drivers!inner(name, company_id),
          vehicles(nummerplaat)
        `)
        .eq('drivers.company_id', companyId)
        .order('is_active', { ascending: false })
        .order('start_date', { ascending: false });

      if (error) {
        console.error('Assignments fetch error:', error);
        toast.error(t('manager.assignments.loadError'));
      } else {
        setAssignments(data || []);
      }
    } catch (error) {
      console.error('Assignments fetch error:', error);
      toast.error(t('manager.assignments.loadError'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeactivate = async (assignmentId: string) => {
    if (isDevMode) {
      setAssignments(prev => prev.map(a => 
        a.id === assignmentId ? { ...a, is_active: false, end_date: new Date().toISOString().split('T')[0] } : a
      ));
      toast.success(t('manager.assignments.deactivated'));
      return;
    }

    const { error } = await supabase
      .from('assignments')
      .update({
        is_active: false,
        end_date: new Date().toISOString().split('T')[0],
      })
      .eq('id', assignmentId);

    if (error) {
      toast.error(t('manager.assignments.deactivateError'));
    } else {
      toast.success(t('manager.assignments.deactivated'));
      fetchAssignments();
    }
  };

  const activeAssignments = assignments.filter((a) => a.is_active);
  const historicalAssignments = assignments.filter((a) => !a.is_active);

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5" />
          <span className="font-medium">{t('manager.assignments.activeAssignments')}</span>
          <Badge variant="secondary">{activeAssignments.length}</Badge>
        </div>
        <Button onClick={() => setShowAddDialog(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('manager.assignments.addAssignment')}
        </Button>
      </div>

      {activeAssignments.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t('manager.assignments.noAssignments')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {activeAssignments.map((assignment) => (
            <Card key={assignment.id} className="border-primary/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{assignment.drivers?.name}</p>
                    <p className="text-lg font-mono text-primary">
                      {assignment.vehicles?.nummerplaat}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t('manager.assignments.since')} {new Date(assignment.start_date).toLocaleDateString('nl-BE')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-green-500/20 text-green-500">{t('manager.assignments.active')}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeactivate(assignment.id)}
                    >
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {historicalAssignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t('manager.assignments.history')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {historicalAssignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="flex items-center justify-between py-2 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-4">
                    <span>{assignment.drivers?.name}</span>
                    <span className="font-mono text-muted-foreground">
                      {assignment.vehicles?.nummerplaat}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {new Date(assignment.start_date).toLocaleDateString('nl-BE')} -{' '}
                    {assignment.end_date
                      ? new Date(assignment.end_date).toLocaleDateString('nl-BE')
                      : t('manager.assignments.today')}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <AssignmentFormDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        onSuccess={() => {
          fetchAssignments();
          setShowAddDialog(false);
          onAssignmentAdded?.();
        }}
        companyId={companyId}
      />
    </div>
  );
}
