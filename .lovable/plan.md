# AI-Powered Onboarding Chatbot Implementation Plan

## Overview

Create an intelligent chatbot assistant that guides company managers through the Chiron API configuration and full onboarding process. The chatbot will be accessible from the Manager Dashboard and provide contextual help based on the current onboarding step.

## Architecture

```
+-------------------+     +--------------------+     +------------------------+
|   Chat Component  | --> | onboarding-chat    | --> | Lovable AI Gateway     |
|   (React UI)      |     | Edge Function      |     | (google/gemini-3-flash)|
+-------------------+     +--------------------+     +------------------------+
        |                         |
        v                         v
+-------------------+     +--------------------+
| Onboarding State  |     | Supabase DB        |
| (useOnboarding)   |     | (chat_messages)    |
+-------------------+     +--------------------+
```

## Components to Create

### 1. Chat UI Components

**File: `src/components/manager/chat/OnboardingChatButton.tsx`**
- Floating action button (FAB) in bottom-right corner
- Shows chat icon with optional unread indicator
- Opens the chat panel when clicked
- Pulses/animates on first onboarding visit to attract attention

**File: `src/components/manager/chat/OnboardingChatPanel.tsx`**
- Slide-in panel or modal chat interface
- Header with "APEX Onboarding Assistent" title and close button
- Message list with user/assistant message bubbles
- Input field with send button
- Typing indicator during AI response
- Quick action buttons for common questions

**File: `src/components/manager/chat/ChatMessage.tsx`**
- Individual message bubble component
- Different styling for user vs assistant messages
- Support for markdown rendering in assistant messages
- Timestamp display

**File: `src/components/manager/chat/QuickActions.tsx`**
- Contextual quick action buttons based on current onboarding step
- Examples: "Waar vind ik mijn Chiron credentials?", "Hoe test ik de verbinding?"

### 2. Backend Edge Function

**File: `supabase/functions/onboarding-chat/index.ts`**
- Receives chat messages from the frontend
- Includes company context (current step, completed steps, company data)
- Calls Lovable AI Gateway with streaming response
- System prompt tailored for Chiron/onboarding expertise

**System Prompt Includes:**
- Knowledge about Chiron API (Vlaamse Overheid taxi registration)
- Step-by-step guidance for each onboarding phase
- Common troubleshooting for API connection issues
- Information about required documents
- Subscription and pricing explanation
- Driver app activation guidance

### 3. Database Schema

**Table: `chat_messages`**
```sql
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

- Stores conversation history per company
- Enables context persistence across sessions
- RLS: Company managers can only access their own messages

### 4. React Hook

**File: `src/hooks/useOnboardingChat.ts`**
- Manages chat state (messages, loading, open/closed)
- Handles sending messages to edge function
- Implements streaming response parsing
- Persists messages to database
- Loads previous conversation on mount

## Integration Points

### ManagerLayout Integration
- Add `OnboardingChatButton` to `ManagerLayout.tsx`
- Pass current onboarding state to chat context
- Show/hide based on user preference

### Context Awareness
The chatbot receives:
- Current onboarding step (1-6)
- Which steps are complete
- Company name and KBO number
- Whether Chiron credentials are configured
- Current tab the user is viewing

## AI System Prompt (Dutch)

```
Je bent de APEX Tracker Onboarding Assistent. Je helpt taxi-exploitanten in Vlaanderen om hun account in te stellen en te verbinden met de Chiron API van de Vlaamse Overheid.

KENNISGEBIEDEN:
1. Chiron API Setup:
   - Client ID en Client Secret verkrijgen via Vlaamse Overheid portaal
   - Test (ACC) vs Productie omgeving
   - Veelvoorkomende fouten en oplossingen
   
2. Onboarding Stappen:
   - Stap 1: Bedrijfsgegevens + exploitatievergunning uploaden
   - Stap 2: Chiron API credentials invoeren en testen
   - Stap 3: Abonnement kiezen op basis van vlootgrootte
   - Stap 4: Voertuigen toevoegen met documenten
   - Stap 5: Chauffeurs registreren met documenten
   - Stap 6: Driver app logins aanmaken
   
3. Documenten:
   - Exploitatievergunning (bedrijf)
   - Keuringsbewijs, papieren wagen (voertuigen)
   - Rijbewijs, bestuurderspas, ID (chauffeurs)

4. Troubleshooting:
   - "Ongeldige credentials" - controleer kopieer/plak fouten
   - "Verbinding mislukt" - controleer juiste omgeving (test/productie)
   - Wachttijden bij Vlaamse Overheid aanvragen

STIJL:
- Antwoord in het Nederlands
- Kort en bondig (max 3 paragrafen)
- Gebruik bulletpoints voor stappen
- Wees behulpzaam en geduldig
```

## User Experience Flow

1. **First Visit**: Chat button pulses to attract attention
2. **Opening Chat**: Welcome message with context-aware greeting
3. **Quick Actions**: Show relevant actions based on current step
4. **Conversation**: Natural language Q&A about setup
5. **Guidance**: Step-by-step instructions with links to relevant tabs
6. **Persistence**: Chat history saved for future sessions

## Quick Action Examples Per Step

| Step | Quick Actions |
|------|---------------|
| API | "Waar vind ik mijn Chiron credentials?", "Wat is het verschil tussen test en productie?" |
| Subscription | "Welk abonnement past bij mij?", "Kan ik later upgraden?" |
| Vehicles | "Welke documenten heb ik nodig?", "Hoe voeg ik meerdere voertuigen toe?" |
| Personnel | "Welke chauffeursdocumenten zijn vereist?", "Hoe maak ik logins aan?" |

## Implementation Order

1. **Database Migration**: Create `chat_messages` table with RLS
2. **Edge Function**: Create `onboarding-chat` with streaming support
3. **React Hook**: Build `useOnboardingChat` for state management
4. **UI Components**: Create chat button, panel, and message components
5. **Integration**: Add to ManagerLayout with context awareness
6. **Quick Actions**: Add contextual quick action buttons
7. **Polish**: Add animations, typing indicators, and error handling

## Technical Considerations

- **Streaming**: Use SSE for real-time token streaming from AI
- **Rate Limiting**: Handle 429/402 errors gracefully with user feedback
- **Offline**: Queue messages if offline, send when reconnected
- **Mobile**: Ensure chat panel works well on mobile devices
- **Accessibility**: Proper ARIA labels and keyboard navigation

## Success Metrics

- Reduced support email volume for onboarding questions
- Faster average onboarding completion time
- Higher Chiron API connection success rate on first attempt
- Positive user feedback on chat helpfulness
