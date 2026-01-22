import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

interface QuickActionsProps {
  currentTab?: string;
  onAction: (message: string) => void;
  disabled?: boolean;
}

export function QuickActions({ currentTab, onAction, disabled }: QuickActionsProps) {
  const { t } = useTranslation();

  // Get quick actions based on current tab
  const getQuickActions = () => {
    const actions: Record<string, Array<{ labelKey: string; messageKey: string }>> = {
      company: [
        { labelKey: 'manager.chat.quickActions.company.dataNeeded', messageKey: 'manager.chat.quickActions.company.dataNeededMessage' },
        { labelKey: 'manager.chat.quickActions.company.uploadPermit', messageKey: 'manager.chat.quickActions.company.uploadPermitMessage' },
      ],
      api: [
        { labelKey: 'manager.chat.quickActions.api.whereCredentials', messageKey: 'manager.chat.quickActions.api.whereCredentialsMessage' },
        { labelKey: 'manager.chat.quickActions.api.testVsProduction', messageKey: 'manager.chat.quickActions.api.testVsProductionMessage' },
        { labelKey: 'manager.chat.quickActions.api.connectionFailed', messageKey: 'manager.chat.quickActions.api.connectionFailedMessage' },
      ],
      subscription: [
        { labelKey: 'manager.chat.quickActions.subscription.whichPlan', messageKey: 'manager.chat.quickActions.subscription.whichPlanMessage' },
        { labelKey: 'manager.chat.quickActions.subscription.canUpgrade', messageKey: 'manager.chat.quickActions.subscription.canUpgradeMessage' },
      ],
      vehicles: [
        { labelKey: 'manager.chat.quickActions.vehicles.documentsNeeded', messageKey: 'manager.chat.quickActions.vehicles.documentsNeededMessage' },
        { labelKey: 'manager.chat.quickActions.vehicles.addMultiple', messageKey: 'manager.chat.quickActions.vehicles.addMultipleMessage' },
      ],
      personnel: [
        { labelKey: 'manager.chat.quickActions.personnel.driverDocuments', messageKey: 'manager.chat.quickActions.personnel.driverDocumentsMessage' },
        { labelKey: 'manager.chat.quickActions.personnel.createLogins', messageKey: 'manager.chat.quickActions.personnel.createLoginsMessage' },
      ],
      assignments: [
        { labelKey: 'manager.chat.quickActions.assignments.assignDriver', messageKey: 'manager.chat.quickActions.assignments.assignDriverMessage' },
      ],
      rides: [
        { labelKey: 'manager.chat.quickActions.rides.viewRides', messageKey: 'manager.chat.quickActions.rides.viewRidesMessage' },
      ],
    };

    const defaultActions = [
      { labelKey: 'manager.chat.quickActions.default.howOnboarding', messageKey: 'manager.chat.quickActions.default.howOnboardingMessage' },
      { labelKey: 'manager.chat.quickActions.default.chironExplain', messageKey: 'manager.chat.quickActions.default.chironExplainMessage' },
      { labelKey: 'manager.chat.quickActions.default.contactSupport', messageKey: 'manager.chat.quickActions.default.contactSupportMessage' },
    ];

    return currentTab && actions[currentTab] ? actions[currentTab] : defaultActions;
  };

  const actions = getQuickActions();

  return (
    <div className="flex flex-wrap gap-2 p-3 border-t bg-muted/30">
      {actions.map((action, index) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          onClick={() => onAction(t(action.messageKey))}
          disabled={disabled}
          className="text-xs h-7"
        >
          {t(action.labelKey)}
        </Button>
      ))}
    </div>
  );
}
