import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  GripVertical,
  Star,
  ExternalLink,
  Loader2,
  Link,
} from 'lucide-react';
import { useAdminTestimonials, type Testimonial } from '@/hooks/useAdminTestimonials';
import { TestimonialFormDialog } from '../dialogs/TestimonialFormDialog';

const PLATFORMS = [
  { value: 'google', label: 'Google Reviews' },
  { value: 'trustpilot', label: 'Trustpilot' },
];

export function TestimonialsTab() {
  const {
    testimonials,
    isLoading,
    isVisible,
    reviewPlatform,
    addTestimonial,
    updateTestimonial,
    deleteTestimonial,
    toggleVisibility,
    updateOrder,
    toggleMasterVisibility,
    saveReviewPlatform,
    isAdding,
    isUpdating,
  } = useAdminTestimonials();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [platformType, setPlatformType] = useState(reviewPlatform?.platform || '');
  const [platformConfig, setPlatformConfig] = useState(reviewPlatform?.config || '');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const handleEdit = (testimonial: Testimonial) => {
    setEditingTestimonial(testimonial);
    setFormOpen(true);
  };

  const handleAdd = () => {
    setEditingTestimonial(null);
    setFormOpen(true);
  };

  const handleSave = async (data: Parameters<typeof addTestimonial>[0]) => {
    if (editingTestimonial) {
      await updateTestimonial({ id: editingTestimonial.id, ...data });
    } else {
      await addTestimonial(data);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmId) {
      await deleteTestimonial(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  const handleToggleVisibility = async (id: string, currentVisibility: boolean) => {
    await toggleVisibility({ id, is_visible: !currentVisibility });
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }

    const draggedIndex = testimonials.findIndex((t) => t.id === draggedId);
    const targetIndex = testimonials.findIndex((t) => t.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedId(null);
      return;
    }

    // Create new order
    const newOrder = [...testimonials];
    const [removed] = newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, removed);

    // Update display_order for all items
    const updates = newOrder.map((t, index) => ({
      id: t.id,
      display_order: index + 1,
    }));

    await updateOrder(updates);
    setDraggedId(null);
  };

  const handleSavePlatform = async () => {
    if (platformType && platformConfig) {
      await saveReviewPlatform({ platform: platformType, config: platformConfig });
    }
  };

  const getSourceBadge = (source: string | null) => {
    switch (source) {
      case 'google':
        return <Badge variant="secondary">Google</Badge>;
      case 'trustpilot':
        return <Badge variant="secondary">Trustpilot</Badge>;
      case 'other':
        return <Badge variant="outline">Extern</Badge>;
      default:
        return <Badge variant="outline">Handmatig</Badge>;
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
      {/* Header with master toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Recensies Beheer</h2>
          <p className="text-muted-foreground">
            Beheer de testimonials die op de website worden getoond
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="master-visibility"
              checked={isVisible}
              onCheckedChange={toggleMasterVisibility}
            />
            <Label htmlFor="master-visibility" className="text-sm">
              Sectie tonen
            </Label>
          </div>
          <Button onClick={handleAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Nieuwe Recensie
          </Button>
        </div>
      </div>

      {/* Platform integration card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Link className="h-5 w-5" />
            Platform Koppeling
          </CardTitle>
          <CardDescription>
            Koppel een extern reviewplatform om widgets te tonen (toekomstige functie)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <Select value={platformType} onValueChange={setPlatformType}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Selecteer platform" />
              </SelectTrigger>
              <SelectContent>
                {PLATFORMS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder={
                platformType === 'google'
                  ? 'Google Place ID...'
                  : platformType === 'trustpilot'
                  ? 'Trustpilot Business Unit ID...'
                  : 'Configuratie...'
              }
              value={platformConfig}
              onChange={(e) => setPlatformConfig(e.target.value)}
              className="flex-1"
              disabled={!platformType}
            />
            <Button
              variant="outline"
              onClick={handleSavePlatform}
              disabled={!platformType || !platformConfig}
            >
              Opslaan
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {platformType === 'google'
              ? 'Vind uw Place ID via Google Maps. Klik op uw bedrijf en kopieer de ID uit de URL.'
              : platformType === 'trustpilot'
              ? 'Vind uw Business Unit ID in uw Trustpilot dashboard onder Instellingen.'
              : 'Selecteer eerst een platform voor instructies.'}
          </p>
        </CardContent>
      </Card>

      {/* Testimonials table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recensies ({testimonials.length})</CardTitle>
          <CardDescription>
            Versleep rijen om de volgorde te wijzigen
          </CardDescription>
        </CardHeader>
        <CardContent>
          {testimonials.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>Nog geen recensies.</p>
              <Button variant="link" onClick={handleAdd}>
                Voeg de eerste recensie toe
              </Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Quote (NL)</TableHead>
                    <TableHead className="w-32">Bedrijf</TableHead>
                    <TableHead className="w-28">Locatie</TableHead>
                    <TableHead className="w-20">Bron</TableHead>
                    <TableHead className="w-24">Beoordeling</TableHead>
                    <TableHead className="w-24 text-center">Zichtbaar</TableHead>
                    <TableHead className="w-24 text-right">Acties</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testimonials.map((testimonial) => (
                    <TableRow
                      key={testimonial.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, testimonial.id)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, testimonial.id)}
                      className={`cursor-move ${
                        draggedId === testimonial.id ? 'opacity-50' : ''
                      }`}
                    >
                      <TableCell>
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="truncate text-sm">
                          "{testimonial.quote_nl.substring(0, 60)}..."
                        </p>
                      </TableCell>
                      <TableCell className="text-sm">{testimonial.company_name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {testimonial.location}
                      </TableCell>
                      <TableCell>{getSourceBadge(testimonial.source)}</TableCell>
                      <TableCell>
                        {testimonial.rating ? (
                          <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`h-3 w-3 ${
                                  i < testimonial.rating!
                                    ? 'fill-yellow-400 text-yellow-400'
                                    : 'text-muted-foreground'
                                }`}
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleToggleVisibility(testimonial.id, testimonial.is_visible)
                          }
                        >
                          {testimonial.is_visible ? (
                            <Eye className="h-4 w-4 text-green-600" />
                          ) : (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {testimonial.external_url && (
                            <Button
                              variant="ghost"
                              size="sm"
                              asChild
                            >
                              <a
                                href={testimonial.external_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(testimonial)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteConfirmId(testimonial.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form dialog */}
      <TestimonialFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        testimonial={editingTestimonial}
        onSave={handleSave}
        isSaving={isAdding || isUpdating}
      />

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recensie verwijderen?</AlertDialogTitle>
            <AlertDialogDescription>
              Weet je zeker dat je deze recensie wilt verwijderen? Dit kan niet ongedaan worden gemaakt.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
