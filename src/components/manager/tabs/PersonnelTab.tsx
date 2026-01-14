import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Users, Edit, Key, ChevronDown, FileText } from 'lucide-react';
import { DriverFormDialog } from '../dialogs/DriverFormDialog';
import { GenerateCredentialsDialog } from '../dialogs/GenerateCredentialsDialog';
import { DocumentUpload } from '../DocumentUpload';
import { MockDocumentUpload } from '../MockDocumentUpload';

interface PersonnelTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
}

interface Driver {
  id: string;
  name: string;
  email: string;
  bestuurderspasnummer: string | null;
  status: string;
  user_id: string | null;
}

// Mock drivers for dev mode
const MOCK_DRIVERS: Driver[] = [
  { id: '1', name: 'Jan Janssen', email: 'jan@demo.be', bestuurderspasnummer: 'BP-001', status: 'active', user_id: 'u1' },
  { id: '2', name: 'Piet Pieters', email: 'piet@demo.be', bestuurderspasnummer: 'BP-002', status: 'active', user_id: null },
  { id: '3', name: 'Klaas Kansen', email: 'klaas@demo.be', bestuurderspasnummer: null, status: 'pending_validation', user_id: null },
];

// Driver document types required
const DRIVER_DOCUMENT_TYPES = ['passport_id', 'rijbewijs', 'bestuurderspas'];

export function PersonnelTab({ companyId, hasSelectedPlan = true }: PersonnelTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [drivers, setDrivers] = useState<Driver[]>(isDevMode ? MOCK_DRIVERS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [generatingFor, setGeneratingFor] = useState<Driver | null>(null);
  const [expandedDriver, setExpandedDriver] = useState<string | null>(null);

  useEffect(() => {
    if (!isDevMode) {
      fetchDrivers();
    }
  }, [companyId, isDevMode]);

  const fetchDrivers = async () => {
    const { data, error } = await supabase
      .from('drivers')
      .select('*')
      .eq('company_id', companyId)
      .order('name');

    if (error) {
      toast.error('Kon chauffeurs niet laden');
    } else {
      setDrivers(data || []);
    }
    setIsLoading(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      case 'expired': return 'bg-orange-500/20 text-orange-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Actief';
      case 'pending_validation': return 'In behandeling';
      case 'suspended': return 'Opgeschort';
      case 'expired': return 'Verlopen';
      case 'draft': return 'Concept';
      default: return status;
    }
  };

  const canGenerateCredentials = (driver: Driver) => {
    return driver.status === 'active' && !driver.user_id;
  };

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  if (!hasSelectedPlan && !isDevMode) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Eerst een abonnement kiezen</h3>
          <p className="text-muted-foreground mb-4">
            Ga naar de API tab, koppel uw Chiron credentials en kies een abonnement voordat u chauffeurs toevoegt.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Users className="h-5 w-5" />
          Chauffeurs ({drivers.length})
        </h2>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Chauffeur Toevoegen
        </Button>
      </div>

      {drivers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Nog geen chauffeurs toegevoegd
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {drivers.map((driver) => (
            <Collapsible
              key={driver.id}
              open={expandedDriver === driver.id}
              onOpenChange={(open) => setExpandedDriver(open ? driver.id : null)}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{driver.name}</h3>
                      <p className="text-sm text-muted-foreground">{driver.email}</p>
                      {driver.bestuurderspasnummer && (
                        <p className="text-sm text-muted-foreground">
                          Pas: {driver.bestuurderspasnummer}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(driver.status)}>
                        {getStatusLabel(driver.status)}
                      </Badge>
                      {driver.user_id && (
                        <Badge variant="outline" className="text-primary">
                          Heeft login
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingDriver(driver)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {canGenerateCredentials(driver) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setGeneratingFor(driver)}
                        >
                          <Key className="h-4 w-4 mr-2" />
                          Login Aanmaken
                        </Button>
                      )}
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <FileText className="h-4 w-4 mr-2" />
                          Documenten
                          <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${expandedDriver === driver.id ? 'rotate-180' : ''}`} />
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                  </div>
                </CardContent>
                <CollapsibleContent>
                  <div className="border-t px-4 py-4">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Verplichte Documenten
                    </h4>
                    {isDevMode ? (
                      <MockDocumentUpload documentTypes={DRIVER_DOCUMENT_TYPES} />
                    ) : (
                      <DocumentUpload
                        entityType="driver"
                        entityId={driver.id}
                        documentTypes={DRIVER_DOCUMENT_TYPES}
                      />
                    )}
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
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
          fetchDrivers();
          setShowAddDialog(false);
          setEditingDriver(null);
        }}
        companyId={companyId}
        driver={editingDriver}
      />

      <GenerateCredentialsDialog
        open={!!generatingFor}
        onClose={() => setGeneratingFor(null)}
        onSuccess={() => {
          fetchDrivers();
          setGeneratingFor(null);
        }}
        driver={generatingFor}
      />
    </div>
  );
}
