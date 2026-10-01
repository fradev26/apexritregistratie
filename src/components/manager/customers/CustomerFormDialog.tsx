import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { validateCustomerContract } from "@/lib/chironContract";
import type { CustomerFull, CustomerInput, CustomerType } from "@/hooks/useCustomersAdmin";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  customer_type: z.enum(["particulier", "zakelijk", "contract"]),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().max(255).email().optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  default_pickup_address: z.string().trim().max(255).optional().or(z.literal("")),
  default_dropoff_address: z.string().trim().max(255).optional().or(z.literal("")),
  company_name: z.string().trim().max(160).optional().or(z.literal("")),
  btw_number: z.string().trim().max(40).optional().or(z.literal("")),
  invoice_address: z.string().trim().max(255).optional().or(z.literal("")),
  contract_number: z.string().trim().max(80).optional().or(z.literal("")),
  contract_party: z.string().trim().max(160).optional().or(z.literal("")),
  chiron_contract_registered: z.boolean().optional(),
  contract_valid_from: z.string().optional().or(z.literal("")),
  contract_valid_until: z.string().optional().or(z.literal("")),
});

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerFull | null;
  onSubmit: (input: CustomerInput) => Promise<boolean | CustomerFull | null>;
}

export function CustomerFormDialog({ open, onOpenChange, customer, onSubmit }: Props) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CustomerInput>({
    name: "",
    customer_type: "particulier",
  });

  useEffect(() => {
    if (open) {
      setForm(
        customer
          ? {
              name: customer.name,
              customer_type: customer.customer_type,
              phone: customer.phone ?? "",
              email: customer.email ?? "",
              notes: customer.notes ?? "",
              default_pickup_address: customer.default_pickup_address ?? "",
              default_dropoff_address: customer.default_dropoff_address ?? "",
              company_name: customer.company_name ?? "",
              btw_number: customer.btw_number ?? "",
              invoice_address: customer.invoice_address ?? "",
              contract_number: customer.contract_number ?? "",
              contract_party: customer.contract_party ?? "",
              chiron_contract_registered: customer.chiron_contract_registered ?? false,
              contract_valid_from: customer.contract_valid_from ?? "",
              contract_valid_until: customer.contract_valid_until ?? "",
            }
          : { name: "", customer_type: "particulier" },
      );
    }
  }, [open, customer]);

  const set = <K extends keyof CustomerInput>(key: K, val: CustomerInput[K]) =>
    setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || t("common.validationError"));
      return;
    }
    const contractError = validateCustomerContract(parsed.data);
    if (contractError) {
      toast.error(contractError);
      return;
    }
    // Normalize empty strings to null
    const payload = Object.fromEntries(
      Object.entries(parsed.data).map(([k, v]) => [k, v === "" ? null : v]),
    ) as unknown as CustomerInput;

    setSaving(true);
    const result = await onSubmit(payload);
    setSaving(false);
    if (result) {
      toast.success(customer ? t("manager.customers.updated") : t("manager.customers.created"));
      onOpenChange(false);
    } else {
      toast.error(t("common.somethingWentWrong"));
    }
  };

  const showBusiness = form.customer_type !== "particulier";
  const showContract = form.customer_type === "contract";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {customer ? t("manager.customers.editTitle") : t("manager.customers.newTitle")}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="general" className="mt-2">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="general">{t("manager.customers.tabs.general")}</TabsTrigger>
            <TabsTrigger value="addresses">{t("manager.customers.tabs.addresses")}</TabsTrigger>
            <TabsTrigger value="business">{t("manager.customers.tabs.business")}</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label>{t("manager.customers.fields.name")} *</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <div>
                <Label>{t("manager.customers.fields.type")} *</Label>
                <Select
                  value={form.customer_type}
                  onValueChange={(v) => set("customer_type", v as CustomerType)}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="particulier">{t("manager.customers.types.particulier")}</SelectItem>
                    <SelectItem value="zakelijk">{t("manager.customers.types.zakelijk")}</SelectItem>
                    <SelectItem value="contract">{t("manager.customers.types.contract")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("manager.customers.fields.phone")}</Label>
                <Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
              </div>
              <div className="col-span-2">
                <Label>{t("manager.customers.fields.email")}</Label>
                <Input
                  type="email"
                  value={form.email ?? ""}
                  onChange={(e) => set("email", e.target.value)}
                />
              </div>
              <div className="col-span-2">
                <Label>{t("manager.customers.fields.notes")}</Label>
                <Textarea
                  rows={3}
                  value={form.notes ?? ""}
                  onChange={(e) => set("notes", e.target.value)}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="addresses" className="space-y-4 pt-4">
            <div>
              <Label>{t("manager.customers.fields.defaultPickup")}</Label>
              <Input
                value={form.default_pickup_address ?? ""}
                onChange={(e) => set("default_pickup_address", e.target.value)}
                placeholder={t("manager.customers.placeholders.address")}
              />
            </div>
            <div>
              <Label>{t("manager.customers.fields.defaultDropoff")}</Label>
              <Input
                value={form.default_dropoff_address ?? ""}
                onChange={(e) => set("default_dropoff_address", e.target.value)}
                placeholder={t("manager.customers.placeholders.address")}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("manager.customers.addressHint")}
            </p>
          </TabsContent>

          <TabsContent value="business" className="space-y-4 pt-4">
            {!showBusiness && (
              <p className="text-sm text-muted-foreground">
                {t("manager.customers.businessHint")}
              </p>
            )}
            {showBusiness && (
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label>{t("manager.customers.fields.companyName")}</Label>
                  <Input
                    value={form.company_name ?? ""}
                    onChange={(e) => set("company_name", e.target.value)}
                  />
                </div>
                <div>
                  <Label>{t("manager.customers.fields.btw")}</Label>
                  <Input
                    value={form.btw_number ?? ""}
                    onChange={(e) => set("btw_number", e.target.value)}
                    placeholder="BE0123.456.789"
                  />
                </div>
                <div className="col-span-2">
                  <Label>{t("manager.customers.fields.invoiceAddress")}</Label>
                  <Input
                    value={form.invoice_address ?? ""}
                    onChange={(e) => set("invoice_address", e.target.value)}
                  />
                </div>
                {showContract && (
                  <>
                    <div>
                      <Label>{t("manager.customers.fields.contractNumber")}</Label>
                      <Input
                        value={form.contract_number ?? ""}
                        onChange={(e) => set("contract_number", e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>{t("manager.customers.fields.contractParty")}</Label>
                      <Input
                        value={form.contract_party ?? ""}
                        onChange={(e) => set("contract_party", e.target.value)}
                      />
                    </div>
                    <div className="col-span-2 flex items-start gap-2">
                      <Checkbox
                        id="chiron_contract_registered"
                        checked={!!form.chiron_contract_registered}
                        onCheckedChange={(v) => set("chiron_contract_registered", v === true)}
                      />
                      <div>
                        <Label htmlFor="chiron_contract_registered">{t("manager.customers.fields.chironRegistered")} *</Label>
                        <p className="text-xs text-muted-foreground">{t("manager.customers.contractChironHint")}</p>
                      </div>
                    </div>
                    <div>
                      <Label>{t("manager.customers.fields.contractFrom")} *</Label>
                      <Input type="date" value={form.contract_valid_from ?? ""}
                        onChange={(e) => set("contract_valid_from", e.target.value)} />
                    </div>
                    <div>
                      <Label>{t("manager.customers.fields.contractUntil")} *</Label>
                      <Input type="date" value={form.contract_valid_until ?? ""}
                        onChange={(e) => set("contract_valid_until", e.target.value)} />
                    </div>
                  </>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
