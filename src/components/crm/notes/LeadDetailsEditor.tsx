import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Pencil, Save, X, Copy, ExternalLink, AlertCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { nl } from "date-fns/locale";
import { toast } from "sonner";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { updateLeadDetails } from "@/lib/crm-notes";
import type { PipelineLead } from "../tabs/CrmPipelineTab";

const EDITABLE_FIELDS = [
  "company",
  "contact_name",
  "phone",
  "email",
  "website",
  "street",
  "house_number",
  "postcode",
  "city",
  "notes",
] as const;

type EditableKey = (typeof EDITABLE_FIELDS)[number];
type FormValues = Record<EditableKey, string>;

const schema = z.object({
  company: z.string().trim().min(1, "Bedrijfsnaam is verplicht").max(200),
  contact_name: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .regex(/^[\d\s+()\-]{6,20}$/, "Ongeldig telefoonnummer")
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email("Ongeldig e-mailadres").max(255).optional().or(z.literal("")),
  website: z
    .string()
    .trim()
    .max(255)
    .refine(
      (v) => {
        if (!v) return true;
        try {
          new URL(v.startsWith("http") ? v : `https://${v}`);
          return true;
        } catch {
          return false;
        }
      },
      { message: "Ongeldige URL" },
    )
    .optional()
    .or(z.literal("")),
  street: z.string().trim().max(200).optional().or(z.literal("")),
  house_number: z.string().trim().max(20).optional().or(z.literal("")),
  postcode: z.string().trim().max(20).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
});

const FIELD_LABELS: Record<EditableKey, string> = {
  company: "Bedrijfsnaam",
  contact_name: "Contactpersoon",
  phone: "Telefoon",
  email: "E-mail",
  website: "Website",
  street: "Straat",
  house_number: "Huisnummer",
  postcode: "Postcode",
  city: "Stad",
  notes: "Opmerkingen",
};

function toFormValues(lead: PipelineLead): FormValues {
  return EDITABLE_FIELDS.reduce((acc, k) => {
    acc[k] = (lead[k] as string | null) ?? "";
    return acc;
  }, {} as FormValues);
}

interface Props {
  lead: PipelineLead;
  onUpdated: (lead: PipelineLead) => void;
}

export default function LeadDetailsEditor({ lead, onUpdated }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState<FormValues>(() => toFormValues(lead));
  const [errors, setErrors] = useState<Partial<Record<EditableKey, string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const initialValues = useMemo(() => toFormValues(lead), [lead]);

  useEffect(() => {
    if (!isEditing) setValues(toFormValues(lead));
  }, [lead, isEditing]);

  useEffect(() => {
    if (isEditing) setTimeout(() => firstInputRef.current?.focus(), 50);
  }, [isEditing]);

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialValues),
    [values, initialValues],
  );

  // Warn on tab close with unsaved changes
  useEffect(() => {
    if (!isDirty || !isEditing) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, isEditing]);

  const handleChange = (k: EditableKey, v: string) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }));
  };

  const handleSave = async () => {
    const result = schema.safeParse(values);
    if (!result.success) {
      const errs: Partial<Record<EditableKey, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as EditableKey;
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      toast.error("Controleer de invoerfouten");
      return;
    }
    setSaving(true);
    const patch: Partial<PipelineLead> = {};
    for (const k of EDITABLE_FIELDS) {
      const newVal = values[k].trim() === "" ? null : values[k].trim();
      const oldVal = (lead[k] as string | null) ?? null;
      if (newVal !== oldVal) (patch as any)[k] = newVal;
    }
    // optimistic
    const optimistic: PipelineLead = { ...lead, ...patch };
    onUpdated(optimistic);
    try {
      const updated = await updateLeadDetails(lead.id, patch);
      if (updated) onUpdated(updated as PipelineLead);
      toast.success("Opgeslagen");
      setIsEditing(false);
    } catch (e: any) {
      onUpdated(lead); // revert
      const msg = String(e?.message || "");
      if (msg.toLowerCase().includes("row-level") || msg.toLowerCase().includes("permission")) {
        toast.error("Je hebt geen rechten om deze lead te bewerken");
      } else {
        toast.error("Opslaan mislukt: " + msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isDirty) {
      setConfirmCancel(true);
      return;
    }
    setIsEditing(false);
  };

  const confirmDiscard = () => {
    setValues(initialValues);
    setErrors({});
    setIsEditing(false);
    setConfirmCancel(false);
  };

  const copy = async (val: string | null, label: string) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      toast.success(`${label} gekopieerd`);
    } catch {
      toast.error("Kopiëren mislukt");
    }
  };

  const websiteHref = lead.website
    ? lead.website.startsWith("http")
      ? lead.website
      : `https://${lead.website}`
    : null;

  const missingCore = !lead.phone || !lead.email || !lead.website;

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <h3 className="text-sm font-semibold">Bedrijfsgegevens</h3>
          <p className="text-xs text-muted-foreground">
            Laatst aangepast:{" "}
            {format(new Date(lead.updated_at), "d MMM yyyy 'om' HH:mm", { locale: nl })}
          </p>
        </div>
        {!isEditing ? (
          <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Bewerken
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={handleCancel} disabled={saving}>
              <X className="h-3.5 w-3.5" />
              Annuleren
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || !isDirty}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Opslaan
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {missingCore && !isEditing && (
          <div className="mb-3 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-xs text-muted-foreground">
            <AlertCircle className="h-3.5 w-3.5 text-warning" />
            Ontbrekende kerngegevens (telefoon / e-mail / website)
          </div>
        )}

        {isEditing ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {EDITABLE_FIELDS.map((k, idx) => {
              const isLong = k === "notes";
              return (
                <div key={k} className={isLong ? "sm:col-span-2" : ""}>
                  <Label htmlFor={`f-${k}`} className="text-xs">
                    {FIELD_LABELS[k]}
                    {k === "company" && <span className="text-destructive"> *</span>}
                  </Label>
                  {isLong ? (
                    <Textarea
                      id={`f-${k}`}
                      value={values[k]}
                      onChange={(e) => handleChange(k, e.target.value)}
                      rows={3}
                      className="mt-1"
                    />
                  ) : (
                    <Input
                      id={`f-${k}`}
                      ref={idx === 0 ? firstInputRef : undefined}
                      value={values[k]}
                      onChange={(e) => handleChange(k, e.target.value)}
                      className="mt-1 h-9"
                    />
                  )}
                  {errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <ReadField label="Bedrijfsnaam" value={lead.company} />
            <ReadField label="Contactpersoon" value={lead.contact_name} />
            <ReadField
              label="Telefoon"
              value={lead.phone}
              action={
                lead.phone ? (
                  <button
                    onClick={() => copy(lead.phone, "Telefoon")}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Kopieer telefoon"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                ) : null
              }
              highlight={!lead.phone}
            />
            <ReadField
              label="E-mail"
              value={lead.email}
              action={
                lead.email ? (
                  <button
                    onClick={() => copy(lead.email, "E-mail")}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Kopieer e-mail"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                ) : null
              }
              highlight={!lead.email}
            />
            <ReadField
              label="Website"
              value={lead.website}
              action={
                websiteHref ? (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Open website"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null
              }
              highlight={!lead.website}
            />
            <ReadField label="Straat" value={lead.street} />
            <ReadField label="Huisnummer" value={lead.house_number} />
            <ReadField label="Postcode" value={lead.postcode} />
            <ReadField label="Stad" value={lead.city} />
            <div className="sm:col-span-2">
              <ReadField label="Opmerkingen" value={lead.notes} multiline />
            </div>
          </div>
        )}
      </CardContent>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Wijzigingen verwerpen?</AlertDialogTitle>
            <AlertDialogDescription>
              Je hebt niet-opgeslagen wijzigingen. Weet je zeker dat je wilt annuleren?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Doorgaan met bewerken</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDiscard}>Verwerpen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function ReadField({
  label,
  value,
  action,
  highlight,
  multiline,
}: {
  label: string;
  value: string | null;
  action?: React.ReactNode;
  highlight?: boolean;
  multiline?: boolean;
}) {
  return (
    <div
      className={`rounded-md px-2 py-1.5 ${
        highlight ? "border border-warning/30 bg-warning/5" : ""
      }`}
    >
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="flex items-start justify-between gap-2">
        <div className={`text-sm ${value ? "text-foreground" : "text-muted-foreground"} ${multiline ? "whitespace-pre-wrap" : "truncate"}`}>
          {value || "—"}
        </div>
        {action}
      </div>
    </div>
  );
}
