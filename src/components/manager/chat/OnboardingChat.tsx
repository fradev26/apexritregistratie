import { useOnboardingChat, CompanyContext } from '@/hooks/useOnboardingChat';
import { OnboardingChatButton } from './OnboardingChatButton';
import { OnboardingChatPanel } from './OnboardingChatPanel';

interface OnboardingChatProps {
  companyId: string;
  companyContext?: CompanyContext;
  currentTab?: string;
}

export function OnboardingChat({ companyId, companyContext, currentTab }: OnboardingChatProps) {
  const {
    messages,
    isLoading,
    isOpen,
    setIsOpen,
    sendMessage,
    clearHistory,
  } = useOnboardingChat({ companyId, companyContext });

  return (
    <>
      <OnboardingChatButton
        onClick={() => setIsOpen(true)}
        isOpen={isOpen}
        showPulse={messages.length === 0}
      />
      {isOpen && (
        <OnboardingChatPanel
          messages={messages}
          isLoading={isLoading}
          onClose={() => setIsOpen(false)}
          onSendMessage={sendMessage}
          onClearHistory={clearHistory}
          currentTab={currentTab}
        />
      )}
    </>
  );
}
