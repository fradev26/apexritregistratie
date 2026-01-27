import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Star } from 'lucide-react';
import type { Testimonial, TestimonialInput } from '@/hooks/useAdminTestimonials';

interface TestimonialFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testimonial?: Testimonial | null;
  onSave: (data: TestimonialInput) => Promise<void>;
  isSaving: boolean;
}

const ROLES = ['Eigenaar', 'Manager', 'Chauffeur', 'Dispatcher', 'Administratie'];
const SOURCES = [
  { value: 'manual', label: 'Handmatig' },
  { value: 'google', label: 'Google Reviews' },
  { value: 'trustpilot', label: 'Trustpilot' },
  { value: 'other', label: 'Overig' },
];
const LOCATIONS = ['Antwerpen', 'Gent', 'Brussel', 'Brugge', 'Leuven', 'Mechelen', 'Hasselt', 'Oostende', 'Kortrijk', 'Aalst'];

export function TestimonialFormDialog({
  open,
  onOpenChange,
  testimonial,
  onSave,
  isSaving,
}: TestimonialFormDialogProps) {
  const [formData, setFormData] = useState<TestimonialInput>({
    quote_nl: '',
    quote_en: '',
    quote_fr: '',
    company_name: '',
    location: '',
    role: '',
    source: 'manual',
    external_url: '',
    rating: null,
    is_visible: true,
  });

  const [customLocation, setCustomLocation] = useState('');
  const [useCustomLocation, setUseCustomLocation] = useState(false);

  useEffect(() => {
    if (testimonial) {
      setFormData({
        quote_nl: testimonial.quote_nl,
        quote_en: testimonial.quote_en,
        quote_fr: testimonial.quote_fr,
        company_name: testimonial.company_name,
        location: testimonial.location,
        role: testimonial.role,
        source: testimonial.source || 'manual',
        external_url: testimonial.external_url || '',
        rating: testimonial.rating,
        is_visible: testimonial.is_visible,
      });
      // Check if location is custom
      if (!LOCATIONS.includes(testimonial.location)) {
        setUseCustomLocation(true);
        setCustomLocation(testimonial.location);
      } else {
        setUseCustomLocation(false);
        setCustomLocation('');
      }
    } else {
      setFormData({
        quote_nl: '',
        quote_en: '',
        quote_fr: '',
        company_name: '',
        location: '',
        role: '',
        source: 'manual',
        external_url: '',
        rating: null,
        is_visible: true,
      });
      setCustomLocation('');
      setUseCustomLocation(false);
    }
  }, [testimonial, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalLocation = useCustomLocation ? customLocation : formData.location;
    await onSave({ ...formData, location: finalLocation });
    onOpenChange(false);
  };

  const handleRatingClick = (rating: number) => {
    setFormData((prev) => ({
      ...prev,
      rating: prev.rating === rating ? null : rating,
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {testimonial ? 'Recensie Bewerken' : 'Nieuwe Recensie'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Quote tabs for multiple languages */}
          <div className="space-y-2">
            <Label>Quote *</Label>
            <Tabs defaultValue="nl" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="nl">Nederlands</TabsTrigger>
                <TabsTrigger value="en">English</TabsTrigger>
                <TabsTrigger value="fr">Français</TabsTrigger>
              </TabsList>
              <TabsContent value="nl">
                <Textarea
                  value={formData.quote_nl}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, quote_nl: e.target.value }))
                  }
                  placeholder="De quote in het Nederlands..."
                  rows={4}
                  required
                />
              </TabsContent>
              <TabsContent value="en">
                <Textarea
                  value={formData.quote_en}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, quote_en: e.target.value }))
                  }
                  placeholder="The quote in English..."
                  rows={4}
                  required
                />
              </TabsContent>
              <TabsContent value="fr">
                <Textarea
                  value={formData.quote_fr}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, quote_fr: e.target.value }))
                  }
                  placeholder="La citation en français..."
                  rows={4}
                  required
                />
              </TabsContent>
            </Tabs>
          </div>

          {/* Company name */}
          <div className="space-y-2">
            <Label htmlFor="company_name">Bedrijfsnaam *</Label>
            <Input
              id="company_name"
              value={formData.company_name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, company_name: e.target.value }))
              }
              placeholder="bijv. Taxibedrijf"
              required
            />
            <p className="text-xs text-muted-foreground">
              Gebruik een geanonimiseerde naam voor privacy
            </p>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Locatie *</Label>
              <div className="flex items-center gap-2">
                <Label htmlFor="custom-location" className="text-xs text-muted-foreground">
                  Aangepaste locatie
                </Label>
                <Switch
                  id="custom-location"
                  checked={useCustomLocation}
                  onCheckedChange={setUseCustomLocation}
                />
              </div>
            </div>
            {useCustomLocation ? (
              <Input
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="Voer locatie in..."
                required
              />
            ) : (
              <Select
                value={formData.location}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, location: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecteer locatie" />
                </SelectTrigger>
                <SelectContent>
                  {LOCATIONS.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {loc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label>Rol *</Label>
            <Select
              value={formData.role}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, role: value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecteer rol" />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Source */}
          <div className="space-y-2">
            <Label>Bron</Label>
            <Select
              value={formData.source || 'manual'}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, source: value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecteer bron" />
              </SelectTrigger>
              <SelectContent>
                {SOURCES.map((src) => (
                  <SelectItem key={src.value} value={src.value}>
                    {src.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* External URL (conditional) */}
          {formData.source !== 'manual' && (
            <div className="space-y-2">
              <Label htmlFor="external_url">Externe URL</Label>
              <Input
                id="external_url"
                type="url"
                value={formData.external_url || ''}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, external_url: e.target.value }))
                }
                placeholder="https://..."
              />
            </div>
          )}

          {/* Rating */}
          <div className="space-y-2">
            <Label>Beoordeling (optioneel)</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleRatingClick(star)}
                  className="p-1 hover:scale-110 transition-transform"
                >
                  <Star
                    className={`w-6 h-6 ${
                      formData.rating && star <= formData.rating
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-muted-foreground'
                    }`}
                  />
                </button>
              ))}
              {formData.rating && (
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, rating: null }))}
                  className="ml-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Wissen
                </button>
              )}
            </div>
          </div>

          {/* Visibility */}
          <div className="flex items-center gap-3">
            <Switch
              id="is_visible"
              checked={formData.is_visible}
              onCheckedChange={(checked) =>
                setFormData((prev) => ({ ...prev, is_visible: checked }))
              }
            />
            <Label htmlFor="is_visible">Zichtbaar op website</Label>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annuleren
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Opslaan...' : testimonial ? 'Bijwerken' : 'Toevoegen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
