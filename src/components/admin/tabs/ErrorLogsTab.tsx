import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  Trash2, 
  ChevronDown, 
  ChevronUp,
  Monitor,
  Clock,
  Building2,
  User,
  Globe,
  Bug
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { ErrorLogsStats } from './ErrorLogsStats';

interface ErrorLog {
  id: string;
  user_id: string | null;
  company_id: string | null;
  error_message: string;
  error_stack: string | null;
  component_stack: string | null;
  page_url: string | null;
  user_agent: string | null;
  user_role: string | null;
  severity: string;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  admin_notes: string | null;
  created_at: string;
}

export function ErrorLogsTab() {
  const [logs, setLogs] = useState<ErrorLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showResolved, setShowResolved] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      let query = (supabase.from('client_error_logs' as any) as any)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (!showResolved) {
        query = query.eq('resolved', false);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs((data || []) as ErrorLog[]);
    } catch (err) {
      toast.error('Kon foutlogs niet laden');
    } finally {
      setIsLoading(false);
    }
  }, [showResolved]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const resolveError = async (id: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await (supabase.from('client_error_logs' as any) as any)
        .update({ 
          resolved: true, 
          resolved_by: user?.id,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', id);
      
      setLogs(prev => prev.map(l => l.id === id ? { ...l, resolved: true } : l));
      toast.success('Fout gemarkeerd als opgelost');
    } catch {
      toast.error('Kon fout niet bijwerken');
    }
  };

  const saveNote = async (id: string) => {
    try {
      await (supabase.from('client_error_logs' as any) as any)
        .update({ admin_notes: noteText })
        .eq('id', id);
      
      setLogs(prev => prev.map(l => l.id === id ? { ...l, admin_notes: noteText } : l));
      setEditingNoteId(null);
      toast.success('Notitie opgeslagen');
    } catch {
      toast.error('Kon notitie niet opslaan');
    }
  };

  const deleteError = async (id: string) => {
    try {
      await (supabase.from('client_error_logs' as any) as any)
        .delete()
        .eq('id', id);
      
      setLogs(prev => prev.filter(l => l.id !== id));
      toast.success('Foutlog verwijderd');
    } catch {
      toast.error('Kon foutlog niet verwijderen');
    }
  };

  const unresolvedCount = logs.filter(l => !l.resolved).length;

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-destructive/10 text-destructive border-destructive/30';
      case 'warning': return 'bg-warning/10 text-warning border-warning/30';
      default: return 'bg-destructive/10 text-destructive border-destructive/30';
    }
  };

  const getRoleLabel = (role: string | null) => {
    switch (role) {
      case 'company_manager': return 'Manager';
      case 'driver': return 'Chauffeur';
      case 'platform_admin': return 'Admin';
      case 'sales': return 'Sales';
      default: return 'Onbekend';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bug className="h-6 w-6 text-destructive" />
            Foutmeldingen
          </h2>
          <p className="text-muted-foreground">
            {unresolvedCount > 0 
              ? `${unresolvedCount} onopgeloste fout${unresolvedCount !== 1 ? 'en' : ''}` 
              : 'Geen onopgeloste fouten 🎉'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={showResolved ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowResolved(!showResolved)}
          >
            {showResolved ? 'Verberg opgeloste' : 'Toon opgeloste'}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchLogs}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Ververs
          </Button>
        </div>
      </div>

      {/* Statistics */}
      <ErrorLogsStats logs={logs} />

      {/* Error list */}
      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-primary" />
            <p className="text-lg font-medium">Geen fouten gevonden</p>
            <p className="text-sm">Het platform draait zonder problemen.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const isExpanded = expandedId === log.id;
            return (
              <Card key={log.id} className={log.resolved ? 'opacity-60' : ''}>
                <CardContent className="p-4">
                  {/* Summary row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant="outline" className={getSeverityColor(log.severity)}>
                          {log.severity === 'critical' ? '🔴' : log.severity === 'warning' ? '🟡' : '🔴'} {log.severity}
                        </Badge>
                        {log.user_role && (
                          <Badge variant="secondary" className="text-xs">
                            <User className="h-3 w-3 mr-1" />
                            {getRoleLabel(log.user_role)}
                          </Badge>
                        )}
                        {log.resolved && (
                          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-xs">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Opgelost
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: nl })}
                        </span>
                      </div>
                      <p className="text-sm font-mono text-foreground truncate">
                        {log.error_message}
                      </p>
                      {log.page_url && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <Globe className="h-3 w-3" />
                          {log.page_url.replace(/^https?:\/\/[^/]+/, '')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!log.resolved && (
                        <Button variant="ghost" size="sm" onClick={() => resolveError(log.id)} title="Markeer als opgelost">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => deleteError(log.id)} title="Verwijder">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                      >
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t pt-4">
                      {/* Full error message */}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Foutmelding</p>
                        <pre className="text-xs bg-muted p-3 rounded-lg overflow-auto max-h-32 font-mono whitespace-pre-wrap break-all">
                          {log.error_message}
                        </pre>
                      </div>

                      {/* Stack trace */}
                      {log.error_stack && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Stack Trace</p>
                          <pre className="text-xs bg-muted p-3 rounded-lg overflow-auto max-h-48 font-mono whitespace-pre-wrap break-all">
                            {log.error_stack}
                          </pre>
                        </div>
                      )}

                      {/* Component stack */}
                      {log.component_stack && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">Component Stack</p>
                          <pre className="text-xs bg-muted p-3 rounded-lg overflow-auto max-h-32 font-mono whitespace-pre-wrap break-all">
                            {log.component_stack}
                          </pre>
                        </div>
                      )}

                      {/* Metadata */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        {log.user_id && (
                          <div>
                            <span className="text-muted-foreground">User ID</span>
                            <p className="font-mono truncate">{log.user_id}</p>
                          </div>
                        )}
                        {log.company_id && (
                          <div>
                            <span className="text-muted-foreground">Company ID</span>
                            <p className="font-mono truncate">{log.company_id}</p>
                          </div>
                        )}
                        {log.page_url && (
                          <div>
                            <span className="text-muted-foreground">Pagina</span>
                            <p className="truncate">{log.page_url}</p>
                          </div>
                        )}
                        {log.user_agent && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground">Browser</span>
                            <p className="truncate">{log.user_agent}</p>
                          </div>
                        )}
                      </div>

                      {/* Admin notes */}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Admin Notities</p>
                        {editingNoteId === log.id ? (
                          <div className="space-y-2">
                            <Textarea
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              placeholder="Voeg een notitie toe..."
                              className="text-sm"
                              rows={2}
                            />
                            <div className="flex gap-2">
                              <Button size="sm" onClick={() => saveNote(log.id)}>Opslaan</Button>
                              <Button size="sm" variant="outline" onClick={() => setEditingNoteId(null)}>Annuleer</Button>
                            </div>
                          </div>
                        ) : (
                          <div 
                            className="text-sm text-muted-foreground bg-muted/50 p-2 rounded cursor-pointer hover:bg-muted"
                            onClick={() => { setEditingNoteId(log.id); setNoteText(log.admin_notes || ''); }}
                          >
                            {log.admin_notes || 'Klik om notitie toe te voegen...'}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
