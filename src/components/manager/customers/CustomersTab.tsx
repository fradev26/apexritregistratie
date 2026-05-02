import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Search, Pencil, Archive, ArchiveRestore, Phone, Mail, MapPin, FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCustomersAdmin, type CustomerFull, type CustomerType } from "@/hooks/useCustomersAdmin";
import { CustomerFormDialog } from "./CustomerFormDialog";
import { toast } from "sonner";

interface Props {
  companyId: string;
}

const typeBadgeVariant = (t: CustomerType) => {
  switch (t) {
    case "contract": return "default";
    case "zakelijk": return "secondary";
    default: return "outline";
  }
};

export function CustomersTab({ companyId }: Props) {
  const { t } = useTranslation();
  const {
    customers,
    loading,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    showArchived,
    setShowArchived,
    stats,
    create,
    update,
    archive,
  } = useCustomersAdmin(companyId);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerFull | null>(null);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (c: CustomerFull) => {
    setEditing(c);
    setFormOpen(true);
  };

  const handleArchive = async (c: CustomerFull) => {
    const ok = await archive(c.id, !c.is_archived);
    if (ok) {
      toast.success(c.is_archived ? t("manager.customers.restored") : t("manager.customers.archived"));
    } else {
      toast.error(t("common.somethingWentWrong"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("manager.customers.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("manager.customers.subtitle")}</p>
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" />
          {t("manager.customers.newCustomer")}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label={t("manager.customers.stats.total")} value={stats.total} />
        <StatCard label={t("manager.customers.types.particulier")} value={stats.particulier} />
        <StatCard label={t("manager.customers.types.zakelijk")} value={stats.zakelijk} />
        <StatCard label={t("manager.customers.types.contract")} value={stats.contract} />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("manager.customers.searchPlaceholder")}
                className="pl-9"
              />
            </div>
            <Tabs value={typeFilter} onValueChange={(v) => setTypeFilter(v as CustomerType | "all")}>
              <TabsList>
                <TabsTrigger value="all">{t("common.all")}</TabsTrigger>
                <TabsTrigger value="particulier">{t("manager.customers.types.particulier")}</TabsTrigger>
                <TabsTrigger value="zakelijk">{t("manager.customers.types.zakelijk")}</TabsTrigger>
                <TabsTrigger value="contract">{t("manager.customers.types.contract")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-2">
              <Switch id="show-archived" checked={showArchived} onCheckedChange={setShowArchived} />
              <Label htmlFor="show-archived" className="cursor-pointer text-sm">
                {t("manager.customers.showArchived")} ({stats.archived})
              </Label>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
          ) : customers.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">{t("manager.customers.empty")}</p>
              {!showArchived && (
                <Button onClick={openNew} variant="outline" className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  {t("manager.customers.newCustomer")}
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("manager.customers.fields.name")}</TableHead>
                    <TableHead>{t("manager.customers.fields.type")}</TableHead>
                    <TableHead>{t("manager.customers.fields.contact")}</TableHead>
                    <TableHead>{t("manager.customers.fields.addresses")}</TableHead>
                    <TableHead>{t("manager.customers.fields.contract")}</TableHead>
                    <TableHead className="text-right">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        <div>{c.name}</div>
                        {c.company_name && (
                          <div className="text-xs text-muted-foreground">{c.company_name}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={typeBadgeVariant(c.customer_type)}>
                          {t(`manager.customers.types.${c.customer_type}`)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-xs">
                          {c.phone && (
                            <div className="flex items-center gap-1">
                              <Phone className="h-3 w-3" /> {c.phone}
                            </div>
                          )}
                          {c.email && (
                            <div className="flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {c.email}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs max-w-[220px]">
                        {c.default_pickup_address && (
                          <div className="flex items-start gap-1 truncate">
                            <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                            <span className="truncate" title={c.default_pickup_address}>
                              {c.default_pickup_address}
                            </span>
                          </div>
                        )}
                        {c.default_dropoff_address && (
                          <div className="flex items-start gap-1 truncate text-muted-foreground">
                            <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                            <span className="truncate" title={c.default_dropoff_address}>
                              {c.default_dropoff_address}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.contract_number && (
                          <div className="flex items-center gap-1">
                            <FileText className="h-3 w-3" />
                            <span className="font-mono">{c.contract_number}</span>
                          </div>
                        )}
                        {c.contract_party && (
                          <div className="text-muted-foreground truncate" title={c.contract_party}>
                            {c.contract_party}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openEdit(c)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => handleArchive(c)}>
                            {c.is_archived ? (
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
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

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editing}
        onSubmit={async (input) => {
          if (editing) return await update(editing.id, input);
          return await create(input);
        }}
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}
