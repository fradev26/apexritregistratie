import { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  MessageSquare,
  Send,
  Search,
  User,
  Bot,
  ShieldCheck,
  Loader2,
  MessagesSquare,
  AlertCircle,
  CalendarDays,
  Settings,
  Cpu,
  FileText,
  Zap,
} from 'lucide-react';
import { formatDistanceToNow, isAfter, subDays, startOfDay } from 'date-fns';
import { nl } from 'date-fns/locale';
import { toast } from 'sonner';

interface ChatMessage {
  id: string;
  company_id: string;
  role: string;
  content: string;
  created_at: string;
  companies: { name: string } | null;
}

interface ConversationGroup {
  company_id: string;
  company_name: string;
  messages: ChatMessage[];
  lastMessage: ChatMessage;
  unanswered: boolean;
}

export function AdminHelpTab() {
  const queryClient = useQueryClient();
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [replyText, setReplyText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading } = useQuery({
    queryKey: ['admin-help-messages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*, companies:company_id(name)')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as ChatMessage[];
    },
    refetchInterval: 15000,
  });

  const sendReply = useMutation({
    mutationFn: async ({ companyId, content }: { companyId: string; content: string }) => {
      const { error } = await supabase.from('chat_messages').insert({
        company_id: companyId,
        role: 'admin',
        content,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-help-messages'] });
      setReplyText('');
      toast.success('Antwoord verzonden');
    },
    onError: () => toast.error('Fout bij verzenden'),
  });

  const conversations = useMemo<ConversationGroup[]>(() => {
    if (!messages?.length) return [];
    const grouped = new Map<string, ChatMessage[]>();
    for (const msg of messages) {
      const existing = grouped.get(msg.company_id) || [];
      existing.push(msg);
      grouped.set(msg.company_id, existing);
    }
    return Array.from(grouped.entries())
      .map(([company_id, msgs]) => {
        const lastMessage = msgs[msgs.length - 1];
        return {
          company_id,
          company_name: lastMessage.companies?.name || 'Onbekend bedrijf',
          messages: msgs,
          lastMessage,
          unanswered: lastMessage.role === 'user',
        };
      })
      .sort((a, b) => new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime());
  }, [messages]);

  const filtered = useMemo(() => {
    if (!searchQuery) return conversations;
    const q = searchQuery.toLowerCase();
    return conversations.filter(
      (c) =>
        c.company_name.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.company_id === selectedCompanyId) || null,
    [conversations, selectedCompanyId]
  );

  // Stats
  const stats = useMemo(() => {
    const now = new Date();
    const weekAgo = subDays(now, 7);
    const todayStart = startOfDay(now);
    const activeConversations = conversations.filter((c) =>
      isAfter(new Date(c.lastMessage.created_at), weekAgo)
    ).length;
    const unanswered = conversations.filter(
      (c) => c.unanswered && isAfter(new Date(c.lastMessage.created_at), weekAgo)
    ).length;
    const todayMessages = messages?.filter((m) => isAfter(new Date(m.created_at), todayStart)).length || 0;
    return { activeConversations, unanswered, todayMessages };
  }, [conversations, messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedConversation?.messages.length]);

  const handleSendReply = () => {
    if (!replyText.trim() || !selectedCompanyId) return;
    sendReply.mutate({ companyId: selectedCompanyId, content: replyText.trim() });
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'user':
        return <User className="h-4 w-4" />;
      case 'assistant':
        return <Bot className="h-4 w-4" />;
      case 'admin':
        return <ShieldCheck className="h-4 w-4" />;
      default:
        return <User className="h-4 w-4" />;
    }
  };

  const getRoleStyle = (role: string) => {
    switch (role) {
      case 'user':
        return 'bg-primary/10 border-primary/20';
      case 'assistant':
        return 'bg-muted border-muted-foreground/20';
      case 'admin':
        return 'bg-green-500/10 border-green-500/20';
      default:
        return 'bg-muted';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'user':
        return 'Manager';
      case 'assistant':
        return 'AI Assistent';
      case 'admin':
        return 'Admin';
      default:
        return role;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Help & Support</h2>
          <p className="text-muted-foreground">Bekijk alle chatgesprekken van managers en stuur antwoorden</p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon">
              <Settings className="h-4 w-4" />
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
            <SheetHeader>
              <SheetTitle>AI Chatbot Instellingen</SheetTitle>
              <SheetDescription>
                Configuratie van de AI-assistent die managers helpt
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 mt-6">
              {/* Model info */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <Label className="text-sm font-medium">AI Model</Label>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <p className="text-sm font-mono">google/gemini-3-flash-preview</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Snel en efficiënt model voor chat-interacties
                  </p>
                </div>
              </div>

              <Separator />

              {/* Streaming */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-primary" />
                  <Label className="text-sm font-medium">Streaming</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="bg-green-500/10 text-green-700">Actief</Badge>
                  <span className="text-xs text-muted-foreground">Antwoorden worden real-time gestreamd</span>
                </div>
              </div>

              <Separator />

              {/* Edge function */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-primary" />
                  <Label className="text-sm font-medium">Backend Functie</Label>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <p className="text-sm font-mono">onboarding-chat</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Verwerkt berichten en stuurt ze door naar de AI Gateway
                  </p>
                </div>
              </div>

              <Separator />

              {/* System prompt */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <Label className="text-sm font-medium">Systeemprompt</Label>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <ScrollArea className="max-h-[300px]">
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
{`Je bent de APEX Tracker Support Assistent. Je helpt taxi-exploitanten in Vlaanderen met alle vragen over het APEX Tracker platform.

KENNISGEBIEDEN:
1. Chiron API & Vlaamse Wetgeving (credentials, test/productie, wettelijke verplichting, boetes)
2. Onboarding (6 stappen: bedrijf, API, abonnement, voertuigen, personeel, activeren)
3. Manager Dashboard (ritten, vloot, instellingen, PDF-exports)
4. Driver App (inloggen, rit starten/stoppen, offline modus, GPS)
5. Documenten & Compliance (exploitatievergunning, keuringsbewijs, bestuurderspas, etc.)
6. Troubleshooting (credentials, verbinding, Chiron-status, driver app problemen)
7. Abonnement & Betaling (Starter €69,95 — Enterprise €39,95 per voertuig/maand)
8. Contactgegevens (0495 81 60 07, taxi@frades.be)

STIJL:
- Antwoord altijd in het Nederlands
- Kort en bondig (max 3 paragrafen)
- Bulletpoints voor stappen en lijsten
- Vriendelijk, behulpzaam en geduldig
- Verwijst naar support bij complexe problemen`}
                    </p>
                  </ScrollArea>
                </div>
                <p className="text-xs text-muted-foreground">
                  De volledige prompt bevat ook dynamische context per bedrijf (naam, KBO, huidige stap, etc.)
                </p>
              </div>

              <Separator />

              {/* Features */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Functies</Label>
                <div className="space-y-2">
                  {[
                    { label: 'Contextbewust', desc: 'Past antwoorden aan op basis van bedrijfsgegevens en huidige stap' },
                    { label: 'Meertalig', desc: 'Standaard Nederlands, past zich aan de gebruiker aan' },
                    { label: 'Rate limiting', desc: 'Bescherming tegen overmatig gebruik (429/402 afhandeling)' },
                    { label: 'Admin interventie', desc: 'Admin kan handmatig antwoorden in gesprekken' },
                    { label: 'E-mailnotificatie', desc: 'Bij elk nieuw gesprek wordt een e-mail gestuurd naar taxi@frades.be' },
                  ].map((feature) => (
                    <div key={feature.label} className="flex items-start gap-2 rounded-lg border border-border p-2.5">
                      <Badge variant="outline" className="text-xs mt-0.5 shrink-0">{feature.label}</Badge>
                      <span className="text-xs text-muted-foreground">{feature.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <MessagesSquare className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.activeConversations}</p>
                <p className="text-xs text-muted-foreground">Actieve gesprekken (7d)</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <AlertCircle className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.unanswered}</p>
                <p className="text-xs text-muted-foreground">Onbeantwoord</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted">
                <CalendarDays className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.todayMessages}</p>
                <p className="text-xs text-muted-foreground">Berichten vandaag</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Two-column chat layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" style={{ minHeight: '500px' }}>
        {/* Left: conversation list */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Gesprekken</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Zoeken..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[400px]">
              {filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Geen gesprekken gevonden</p>
              ) : (
                <div className="divide-y divide-border">
                  {filtered.map((conv) => (
                    <button
                      key={conv.company_id}
                      onClick={() => setSelectedCompanyId(conv.company_id)}
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${
                        selectedCompanyId === conv.company_id ? 'bg-accent' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-sm truncate">{conv.company_name}</span>
                        <div className="flex items-center gap-1.5">
                          {conv.unanswered && (
                            <span className="h-2 w-2 rounded-full bg-orange-500" />
                          )}
                          <Badge variant="secondary" className="text-xs">
                            {conv.messages.length}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {conv.lastMessage.content.substring(0, 50)}
                        {conv.lastMessage.content.length > 50 ? '...' : ''}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(conv.lastMessage.created_at), {
                          addSuffix: true,
                          locale: nl,
                        })}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Right: conversation view */}
        <Card className="lg:col-span-2 flex flex-col">
          {selectedConversation ? (
            <>
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  <CardTitle className="text-base">{selectedConversation.company_name}</CardTitle>
                  <Badge variant="outline" className="text-xs">
                    {selectedConversation.messages.length} berichten
                  </Badge>
                </div>
              </CardHeader>
              <ScrollArea className="flex-1 p-4" style={{ maxHeight: '360px' }}>
                <div className="space-y-3">
                  {selectedConversation.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex gap-3 p-3 rounded-lg border ${getRoleStyle(msg.role)}`}
                    >
                      <div className="mt-0.5">{getRoleIcon(msg.role)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-medium">{getRoleLabel(msg.role)}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(msg.created_at), {
                              addSuffix: true,
                              locale: nl,
                            })}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>
              <div className="p-4 border-t border-border">
                <div className="flex gap-2">
                  <Textarea
                    placeholder="Typ uw antwoord..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="min-h-[60px] resize-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendReply();
                      }
                    }}
                  />
                  <Button
                    onClick={handleSendReply}
                    disabled={!replyText.trim() || sendReply.isPending}
                    className="self-end"
                  >
                    {sendReply.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Selecteer een gesprek om te bekijken</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
