/**
 * LogoUploader — logo selectie/preview/verwijder voor tenant branding.
 *
 * Upload naar Supabase Storage bucket `tenant-branding/{companyId}/logo.{ext}`.
 * Validatie: PNG/JPG/SVG, max 2 MB.
 */
import { useRef, useState } from "react";
import { Loader2, Upload, Trash2, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ALLOWED = ["image/png", "image/jpeg", "image/svg+xml"];
const MAX_BYTES = 2 * 1024 * 1024;
const BUCKET = "tenant-branding";

interface Props {
  companyId: string;
  logoUrl: string | null;
  onChange: (url: string | null) => void;
}

function extFromType(t: string): string {
  if (t === "image/png") return "png";
  if (t === "image/jpeg") return "jpg";
  if (t === "image/svg+xml") return "svg";
  return "bin";
}

export function LogoUploader({ companyId, logoUrl, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [imgError, setImgError] = useState(false);

  const triggerSelect = () => inputRef.current?.click();

  const handleFile = async (file: File) => {
    if (!ALLOWED.includes(file.type)) {
      toast.error("Alleen PNG, JPG of SVG toegestaan");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Logo mag maximaal 2 MB zijn");
      return;
    }
    setBusy(true);
    try {
      const path = `${companyId}/logo.${extFromType(file.type)}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (error) throw error;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      // Cache-buster zodat de nieuwe logo direct zichtbaar is.
      const url = `${data.publicUrl}?v=${Date.now()}`;
      setImgError(false);
      onChange(url);
      toast.success("Logo geüpload");
    } catch (e) {
      toast.error("Upload mislukt");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!logoUrl) return;
    setBusy(true);
    try {
      // Pad herleiden uit URL
      const match = logoUrl.match(/tenant-branding\/(.+?)(\?.*)?$/);
      if (match) {
        await supabase.storage.from(BUCKET).remove([match[1]]);
      }
      onChange(null);
      toast.success("Logo verwijderd");
    } catch {
      toast.error("Verwijderen mislukt");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="h-16 w-16 shrink-0 rounded border border-border bg-muted/40 flex items-center justify-center overflow-hidden">
          {logoUrl && !imgError ? (
            <img
              src={logoUrl}
              alt="Logo"
              className="max-h-full max-w-full object-contain"
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
            />
          ) : (
            <ImageOff className="h-5 w-5 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={triggerSelect} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 mr-1.5" />}
            {logoUrl ? "Vervangen" : "Logo uploaden"}
          </Button>
          {logoUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={handleRemove} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Verwijderen
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">PNG, JPG of SVG · max 2 MB</p>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
