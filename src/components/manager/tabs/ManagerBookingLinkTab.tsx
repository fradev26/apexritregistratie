/**
 * ManagerBookingLinkTab — beheer publieke booking-link + iframe-snippet.
 *
 * Manager kan booking aan/uit zetten en de slug + embedcode kopiëren.
 * RLS: managers mogen hun eigen company-rij updaten (bestaande policy).
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, ExternalLink, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  companyId: string;
}

export function ManagerBookingLinkTab({ companyId }: Props) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slug, setSlug] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [brandColor, setBrandColor] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("companies")
        .select("booking_slug, booking_enabled, booking_brand_color")
        .eq("id", companyId)
        .maybeSingle();
      if (data) {
        setSlug(data.booking_slug ?? "");
        setEnabled(!!data.booking_enabled);
        setBrandColor(data.booking_brand_color ?? "");
      }
      setLoading(false);
    })();
  }, [companyId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const bookingUrl = slug ? `${origin}/book/${slug}` : "";
  const embed = bookingUrl
    ? `<iframe src="${bookingUrl}" width="100%" height="720" style="border:0;max-width:560px;" title="Boek een rit" loading="lazy"></iframe>`
    : "";

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} gekopieerd`);
    } catch {
      toast.error("Kon niet kopiëren");
    }
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("companies")
      .update({
        booking_enabled: enabled,
        booking_brand_color: brandColor.trim() || null,
      })
      .eq("id", companyId);
    setSaving(false);
    if (error) {
      toast.error("Opslaan mislukt");
      return;
    }
    toast.success("Instellingen opgeslagen");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Online boekingen</CardTitle>
          <CardDescription>
            Geef klanten een vaste link en/of embed het boekingsformulier op je website.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <p className="font-medium text-sm">Online boeken activeren</p>
              <p className="text-xs text-muted-foreground">
                Wanneer uitgeschakeld, ziet de bezoeker een nette foutpagina.
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <div className="space-y-2">
            <Label>Publieke booking-link</Label>
            <div className="flex gap-2">
              <Input value={bookingUrl} readOnly className="font-mono text-xs" />
              <Button type="button" variant="outline" size="icon" onClick={() => copy(bookingUrl, "Link")}>
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => window.open(bookingUrl, "_blank", "noopener")}
                disabled={!enabled}
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Slug: <code className="bg-muted px-1 rounded">{slug || "—"}</code>
            </p>
          </div>

          <div className="space-y-2">
            <Label>Embed-snippet</Label>
            <Textarea value={embed} readOnly rows={3} className="font-mono text-xs" />
            <Button type="button" variant="outline" size="sm" onClick={() => copy(embed, "Snippet")}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Snippet kopiëren
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="brand">Accentkleur (optioneel)</Label>
            <Input
              id="brand"
              type="text"
              placeholder="#1a73e8"
              value={brandColor}
              maxLength={20}
              onChange={(e) => setBrandColor(e.target.value)}
              className="max-w-xs"
            />
          </div>

          <div className="pt-2">
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-1.5" /> Opslaan
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {enabled && bookingUrl && (
        <Card>
          <CardHeader>
            <CardTitle>Voorbeeld</CardTitle>
            <CardDescription>Zo ziet je boekingsformulier eruit voor klanten.</CardDescription>
          </CardHeader>
          <CardContent>
            <iframe
              src={bookingUrl}
              title="Booking preview"
              className="w-full rounded-md border border-border"
              style={{ height: 720, maxWidth: 560 }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
