-- Create chat_messages table for onboarding chatbot
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for faster lookups by company
CREATE INDEX idx_chat_messages_company_id ON public.chat_messages(company_id);
CREATE INDEX idx_chat_messages_created_at ON public.chat_messages(created_at);

-- Enable Row Level Security
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Company managers can view their own company's chat messages
CREATE POLICY "Company managers can view their chat messages"
ON public.chat_messages
FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'company_manager'
  )
);

-- RLS Policy: Company managers can insert chat messages for their company
CREATE POLICY "Company managers can insert chat messages"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'company_manager'
  )
);

-- RLS Policy: Platform admins can view all chat messages (for support purposes)
CREATE POLICY "Platform admins can view all chat messages"
ON public.chat_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'platform_admin'
  )
);