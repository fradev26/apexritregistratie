import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Car, Users, Link2, Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VehiclesSection } from './VehiclesSection';
import { PersonnelSection } from './PersonnelSection';
import { AssignmentsSection } from './AssignmentsSection';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';
import { OnboardingStepCard } from '../OnboardingStepCard';

interface FleetTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
  onRefreshProgress?: () => Promise<void>;
}

type FleetStep = 'vehicles' | 'personnel' | 'assignments';

const FLEET_STEPS: { key: FleetStep; icon: typeof Car; labelKey: string }[] = [
  { key: 'vehicles', icon: Car, labelKey: 'manager.fleet.vehicles' },
  { key: 'personnel', icon: Users, labelKey: 'manager.fleet.personnel' },
  { key: 'assignments', icon: Link2, labelKey: 'manager.fleet.assignments' },
];

export function FleetTab({ 
  companyId, 
  hasSelectedPlan = true, 
  onStepComplete, 
  onNextStep,
  showOnboardingCard,
  step,
  onRefreshProgress
}: FleetTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [activeStep, setActiveStep] = useState<FleetStep>('vehicles');
  const [vehicleCount, setVehicleCount] = useState(0);
  const [driverWithLoginCount, setDriverWithLoginCount] = useState(0);
  const [assignmentCount, setAssignmentCount] = useState(0);

  useEffect(() => {
    if (!isDevMode) {
      fetchCounts();
    } else {
      // Dev mode: set mock counts
      setVehicleCount(3);
      setDriverWithLoginCount(1);
      setAssignmentCount(2);
    }
  }, [companyId, isDevMode]);

  const fetchCounts = async () => {
    try {
      const [vehiclesResult, driversResult, assignmentsResult] = await Promise.all([
        supabase.from('vehicles').select('id', { count: 'exact' }).eq('company_id', companyId),
        supabase.from('drivers').select('id', { count: 'exact' }).eq('company_id', companyId).not('user_id', 'is', null),
        supabase
          .from('assignments')
          .select('id, drivers!inner(company_id)', { count: 'exact' })
          .eq('is_active', true)
          .eq('drivers.company_id', companyId)
      ]);

      setVehicleCount(vehiclesResult.count || 0);
      setDriverWithLoginCount(driversResult.count || 0);
      setAssignmentCount(assignmentsResult.count || 0);
    } catch (error) {
      console.error('Fleet counts fetch error:', error);
    }
  };

  const handleVehicleAdded = () => {
    fetchCounts();
    // Auto-advance to personnel if first vehicle added
    if (vehicleCount === 0) {
      setTimeout(() => setActiveStep('personnel'), 500);
    }
  };

  const handleDriverAdded = async () => {
    await fetchCounts();
    
    // Auto-create assignment if exactly 1 vehicle and 1 driver exist
    if (!isDevMode) {
      try {
        const [vehiclesResult, driversResult] = await Promise.all([
          supabase.from('vehicles').select('id').eq('company_id', companyId),
          supabase.from('drivers').select('id').eq('company_id', companyId).not('user_id', 'is', null),
        ]);
        
        const vehicles = vehiclesResult.data || [];
        const drivers = driversResult.data || [];
        
        if (vehicles.length === 1 && drivers.length === 1) {
          // Check if assignment already exists
          const { data: existing } = await supabase
            .from('assignments')
            .select('id')
            .eq('driver_id', drivers[0].id)
            .eq('vehicle_id', vehicles[0].id)
            .eq('is_active', true)
            .maybeSingle();
          
          if (!existing) {
            await supabase.from('assignments').insert({
              driver_id: drivers[0].id,
              vehicle_id: vehicles[0].id,
              is_active: true,
            });
            await fetchCounts();
            setActiveStep('assignments');
          }
        }
      } catch (error) {
        console.error('Auto-assign error:', error);
      }
    }
    
    onStepComplete?.();
    if (driverWithLoginCount === 0) {
      setTimeout(() => setActiveStep('assignments'), 500);
    }
  };

  const handleAssignmentAdded = () => {
    fetchCounts();
  };

  const isStepComplete = (stepKey: FleetStep) => {
    switch (stepKey) {
      case 'vehicles': return vehicleCount > 0;
      case 'personnel': return driverWithLoginCount > 0;
      case 'assignments': return assignmentCount > 0;
    }
  };

  const getStepStatus = (stepKey: FleetStep) => {
    const stepIndex = FLEET_STEPS.findIndex(s => s.key === stepKey);
    const activeIndex = FLEET_STEPS.findIndex(s => s.key === activeStep);
    
    if (isStepComplete(stepKey)) return 'complete';
    if (stepIndex === activeIndex) return 'active';
    if (stepIndex < activeIndex) return 'incomplete';
    return 'upcoming';
  };

  // Build checklist for onboarding card
  const checklist = [
    { label: t('manager.fleet.addVehicle'), isComplete: vehicleCount > 0 },
    { label: t('manager.fleet.addDriverWithLogin'), isComplete: driverWithLoginCount > 0 },
    { label: t('manager.fleet.createAssignment'), isComplete: assignmentCount > 0 },
  ];

  // All fleet steps complete when vehicles, drivers with login, and assignments exist
  const allComplete = vehicleCount > 0 && driverWithLoginCount > 0 && assignmentCount > 0;

  // Auto-redirect to API tab when all fleet steps are complete
  useEffect(() => {
    if (allComplete && activeStep === 'assignments' && onNextStep) {
      // Small delay to show success state before navigating
      const timer = setTimeout(() => {
        onNextStep();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [allComplete, activeStep, onNextStep]);

  if (!hasSelectedPlan) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t('manager.fleet.selectPlanFirst')}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Onboarding Card */}
      {showOnboardingCard && step && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          isComplete={allComplete}
          checklist={checklist}
          onNextStep={allComplete ? onNextStep : undefined}
          nextStepLabel={t('manager.fleet.goToApi')}
        />
      )}

      {/* Sub-navigation Stepper */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2">
            {FLEET_STEPS.map((fleetStep, index) => {
              const Icon = fleetStep.icon;
              const status = getStepStatus(fleetStep.key);
              const isActive = activeStep === fleetStep.key;
              const isComplete = status === 'complete';
              
              return (
                <Button
                  key={fleetStep.key}
                  variant={isActive ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveStep(fleetStep.key)}
                  className={cn(
                    'gap-1.5 transition-all text-xs sm:text-sm px-2 sm:px-3',
                    isComplete && !isActive && 'border-green-500/50 text-green-600 hover:text-green-700'
                  )}
                >
                  {isComplete ? (
                    <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  )}
                  <span className="truncate">{t(fleetStep.labelKey)}</span>
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Active Section Content */}
      <div className="min-h-[300px]">
        {activeStep === 'vehicles' && (
          <VehiclesSection
            companyId={companyId}
            hasSelectedPlan={hasSelectedPlan}
            onVehicleAdded={handleVehicleAdded}
          />
        )}
        {activeStep === 'personnel' && (
          <PersonnelSection
            companyId={companyId}
            hasSelectedPlan={hasSelectedPlan}
            onDriverAdded={handleDriverAdded}
          />
        )}
        {activeStep === 'assignments' && (
          <AssignmentsSection
            companyId={companyId}
            onAssignmentAdded={handleAssignmentAdded}
          />
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={() => {
            const currentIndex = FLEET_STEPS.findIndex(s => s.key === activeStep);
            if (currentIndex > 0) {
              setActiveStep(FLEET_STEPS[currentIndex - 1].key);
            }
          }}
          disabled={activeStep === 'vehicles'}
        >
          {t('common.previous')}
        </Button>
        
        {activeStep !== 'assignments' ? (
          <Button
            onClick={async () => {
              const currentIndex = FLEET_STEPS.findIndex(s => s.key === activeStep);
              if (currentIndex < FLEET_STEPS.length - 1) {
                // Refresh progress when navigating from personnel to assignments
                if (activeStep === 'personnel') {
                  await onRefreshProgress?.();
                }
                setActiveStep(FLEET_STEPS[currentIndex + 1].key);
              }
            }}
          >
            {t('common.next')}
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        ) : allComplete && onNextStep ? (
          <Button onClick={onNextStep}>
            {t('manager.fleet.goToApi')}
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
