/**
 * ManagerBookingLinkTab — beheer publieke booking-link, snippet en huisstijl.
 *
 * Huisstijl wordt opgeslagen in `tenant_branding` (preset + logo).
 * RLS: managers mogen hun eigen company-rij + tenant_branding-rij beheren.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, ExternalLink, Loader2, CheckCircle2, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { BrandingPresetPicker } from "@/components/manager/branding/BrandingPresetPicker";
import { LogoUploader } from "@/components/manager/branding/LogoUploader";
import { useTenantBranding } from "@/hooks/useTenantBranding";
import type { BrandingPreset } from "@/lib/brandingPresets";
import { WebsiteLeadCta } from "@/components/manager/WebsiteLeadCta";

interface Props {
  companyId: string;
}

const PUBLIC_BOOKING_BASE_URL = "https://apextracker.be";

export function ManagerBookingLinkTab({ companyId }: Props) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingBranding, setSavingBranding] = useState(false);
  const [slug, setSlug] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  const { branding, save: saveBranding } = useTenantBranding(companyId);
  const preset: BrandingPreset = branding?.color_preset ?? "default";
  const logoUrl = branding?.logo_url ?? null;

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("companies")
        .select("booking_slug, booking_enabled")
        .eq("id", companyId)
        .maybeSingle();
      if (data) {
        setSlug(data.booking_slug ?? "");
        setEnabled(!!data.booking_enabled);
      }
      setLoading(false);
    })();
  }, [companyId]);

  const bookingUrl = slug ? `${PUBLIC_BOOKING_BASE_URL}/book/${slug}` : "";
  const embed = bookingUrl
    ? `<iframe src="${bookingUrl}" width="100%" height="720" style="border:0;max-width:560px;" title="${t("managerBookingLink.iframeTitle")}" loading="lazy"></iframe>`
    : "";

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("managerBookingLink.copied", { label }));
    } catch {
      toast.error(t("managerBookingLink.copyError"));
    }
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("companies")
      .update({ booking_enabled: enabled })
      .eq("id", companyId);
    setSaving(false);
    if (error) {
      toast.error(t("managerBookingLink.saveError"));
      return;
    }
    toast.success(t("managerBookingLink.saved"));
    setPreviewKey((k) => k + 1);
  };

  const handlePresetChange = async (next: BrandingPreset) => {
    setSavingBranding(true);
    const { error } = await saveBranding({ color_preset: next });
    setSavingBranding(false);
    if (error) {
      toast.error("Kon huisstijl niet opslaan");
      return;
    }
    setPreviewKey((k) => k + 1);
  };

  const handleLogoChange = async (url: string | null) => {
    const { error } = await saveBranding({ logo_url: url });
    if (error) {
      toast.error("Kon logo niet opslaan");
      return;
    }
    setPreviewKey((k) => k + 1);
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
          <CardTitle>{t("managerBookingLink.cardTitle")}</CardTitle>
          <CardDescription>{t("managerBookingLink.cardDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <p className="font-medium text-sm">{t("managerBookingLink.enableTitle")}</p>
              <p className="text-xs text-muted-foreground">
                {t("managerBookingLink.enableDesc")}
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <div className="space-y-2">
            <Label>{t("managerBookingLink.publicLink")}</Label>
            <div className="flex gap-2">
              <Input value={bookingUrl} readOnly className="font-mono text-xs" />
              <Button type="button" variant="outline" size="icon" onClick={() => copy(bookingUrl, t("managerBookingLink.linkLabel"))}>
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
              {t("managerBookingLink.slugLabel")}: <code className="bg-muted px-1 rounded">{slug || "—"}</code>
            </p>
          </div>

          <div className="space-y-2">
            <Label>{t("managerBookingLink.embedSnippet")}</Label>
            <Textarea value={embed} readOnly rows={3} className="font-mono text-xs" />
            <Button type="button" variant="outline" size="sm" onClick={() => copy(embed, t("managerBookingLink.snippetLabel"))}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> {t("managerBookingLink.copySnippet")}
            </Button>
          </div>

          <div className="pt-2">
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-1.5" /> {t("managerBookingLink.save")}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <WebsiteLeadCta companyId={companyId} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4" /> Huisstijl
          </CardTitle>
          <CardDescription>
            Kies een kleurenthema en upload je logo. Wijzigingen verschijnen direct op de publieke booking-pagina.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>Kleurenthema {savingBranding && <Loader2 className="inline h-3 w-3 animate-spin ml-1" />}</Label>
            <BrandingPresetPicker value={preset} onChange={handlePresetChange} />
          </div>

          <div className="space-y-2">
            <Label>Logo</Label>
            <LogoUploader
              companyId={companyId}
              logoUrl={logoUrl}
              onChange={handleLogoChange}
            />
          </div>
        </CardContent>
      </Card>

      {enabled && bookingUrl && (
        <Card>
          <CardHeader>
            <CardTitle>{t("managerBookingLink.previewTitle")}</CardTitle>
            <CardDescription>{t("managerBookingLink.previewDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <iframe
              key={previewKey}
              src={bookingUrl}
              title={t("managerBookingLink.previewTitle")}
              className="w-full rounded-md border border-border"
              style={{ height: 720, maxWidth: 560 }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
