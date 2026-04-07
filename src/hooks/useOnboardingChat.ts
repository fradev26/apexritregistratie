import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface CompanyContext {
  companyName?: string;
  kboNumber?: string;
  currentStep?: number;
  completedSteps?: string[];
  hasChironCredentials?: boolean;
  currentTab?: string;
}

interface UseOnboardingChatProps {
  companyId: string;
  companyContext?: CompanyContext;
}

interface UseOnboardingChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  sendMessage: (content: string) => Promise<void>;
  clearHistory: () => Promise<void>;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/onboarding-chat`;

export function useOnboardingChat({ 
  companyId, 
  companyContext 
}: UseOnboardingChatProps): UseOnboardingChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  // Load previous messages on mount
  useEffect(() => {
    const loadMessages = async () => {
      if (!companyId) return;

      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading chat messages:', error);
        return;
      }

      if (data) {
        setMessages(data.map(msg => ({
          id: msg.id,
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
          created_at: msg.created_at,
        })));
      }
    };

    loadMessages();
  }, [companyId]);

  const saveMessage = async (role: 'user' | 'assistant', content: string): Promise<string | null> => {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        company_id: companyId,
        role,
        content,
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error saving message:', error);
      return null;
    }

    return data?.id || null;
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isLoading) return;

    const isFirstMessage = messages.length === 0;

    // Add user message to state
    const userMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: content.trim(),
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    // Save user message to database
    const savedUserId = await saveMessage('user', content.trim());
    if (savedUserId) {
      setMessages(prev => 
        prev.map(m => m.id === userMessage.id ? { ...m, id: savedUserId } : m)
      );
    }

    // Send email notification on first message of a conversation
    if (isFirstMessage) {
      supabase.functions.invoke('send-chat-notification', {
        body: {
          companyName: companyContext?.companyName || 'Onbekend bedrijf',
          companyEmail: undefined,
          firstMessage: content.trim(),
        },
      }).catch(err => console.error('Chat notification email failed:', err));
    }

    // Prepare messages for API (last 10 messages for context)
    const apiMessages = [...messages, userMessage]
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content }));

    let assistantContent = '';
    const assistantMessageId = `temp-assistant-${Date.now()}`;

    try {
      const response = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: apiMessages,
          companyContext,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Er ging iets mis');
      }

      if (!response.body) {
        throw new Error('Geen response ontvangen');
      }

      // Add empty assistant message
      setMessages(prev => [...prev, {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        created_at: new Date().toISOString(),
      }]);

      // Stream the response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        // Process line-by-line
        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(jsonStr);
            const deltaContent = parsed.choices?.[0]?.delta?.content;
            if (deltaContent) {
              assistantContent += deltaContent;
              setMessages(prev =>
                prev.map(m =>
                  m.id === assistantMessageId
                    ? { ...m, content: assistantContent }
                    : m
                )
              );
            }
          } catch {
            // Incomplete JSON, put back and wait
            textBuffer = line + '\n' + textBuffer;
            break;
          }
        }
      }

      // Save assistant message to database
      if (assistantContent) {
        const savedAssistantId = await saveMessage('assistant', assistantContent);
        if (savedAssistantId) {
          setMessages(prev =>
            prev.map(m =>
              m.id === assistantMessageId ? { ...m, id: savedAssistantId } : m
            )
          );
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      
      // Remove the empty assistant message on error
      setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
      
      toast({
        title: 'Fout',
        description: error instanceof Error ? error.message : 'Er ging iets mis met de chat',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [messages, isLoading, companyId, companyContext, toast]);

  const clearHistory = useCallback(async () => {
    const { error } = await supabase
      .from('chat_messages')
      .delete()
      .eq('company_id', companyId);

    if (error) {
      console.error('Error clearing chat history:', error);
      toast({
        title: 'Fout',
        description: 'Kon chatgeschiedenis niet wissen',
        variant: 'destructive',
      });
      return;
    }

    setMessages([]);
    toast({
      title: 'Chatgeschiedenis gewist',
      description: 'Alle berichten zijn verwijderd',
    });
  }, [companyId, toast]);

  return {
    messages,
    isLoading,
    isOpen,
    setIsOpen,
    sendMessage,
    clearHistory,
  };
}
