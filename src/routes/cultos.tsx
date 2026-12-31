import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import {
  Calendar,
  CalendarRange,
  Edit3,
  FileText,
  Loader2,
  Mic2,
  Music,
  Plus,
  Printer,
  Search,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PrivateToolGate } from "@/components/private-tool-gate";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import {
  DEFAULT_SERVICE_ORDERS,
  formatDateBr,
  SERVICE_TYPE_LABELS,
  SERVICE_TYPE_VALUES,
  servicePlanInput,
  todayIsoDate,
  type ServicePlan,
  type ServiceType,
} from "@/lib/ministry";
import { deleteServicePlan, listServicePlans, saveServicePlan } from "@/lib/ministry.functions";
import { cn } from "@/lib/utils";

const cultosSearchSchema = z.object({
  planTitle: z.string().max(200).optional(),
  planDate: z.string().max(20).optional(),
  planType: z.enum(SERVICE_TYPE_VALUES).optional(),
  planPreacher: z.string().max(150).optional(),
  planElder: z.string().max(150).optional(),
});

export const Route = createFileRoute("/cultos")({
  validateSearch: (search) => cultosSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Cultos e Escalas — Meu Refúgio" },
      {
        name: "description",
        content:
          "Organize a ordem do culto de Sábado, Quarta, Domingo ou programas especiais com escala de pregador, ancião, louvor e diáconos.",
      },
    ],
  }),
  component: ServicePlansPage,
});

type FilterType = ServiceType | "all";

function ServicePlansPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState<FilterType>("all");
  const [searchText, setSearchText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ServicePlan | null>(null);
  const [viewing, setViewing] = useState<ServicePlan | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ServicePlan | null>(null);

  const [title, setTitle] = useState("");
  const [serviceType, setServiceType] = useState<ServiceType>("sabado");
  const [serviceDate, setServiceDate] = useState(todayIsoDate);
  const [preacher, setPreacher] = useState("");
  const [elderOnDuty, setElderOnDuty] = useState("");
  const [worshipTeam, setWorshipTeam] = useState("");
  const [deacons, setDeacons] = useState("");
  const [orderItems, setOrderItems] = useState(DEFAULT_SERVICE_ORDERS.sabado);
  const [notes, setNotes] = useState("");

  // Auto-open pre-filled dialog when arriving from Agenda ("Planejar este culto")
  useEffect(() => {
    if (!user) return;
    if (!search.planTitle && !search.planDate) return;
    const presetType: ServiceType = search.planType ?? "sabado";
    setEditing(null);
    setTitle(search.planTitle ?? SERVICE_TYPE_LABELS[presetType]);
    setServiceType(presetType);
    setServiceDate(search.planDate ?? todayIsoDate());
    setPreacher(search.planPreacher ?? "");
    setElderOnDuty(search.planElder ?? "");
    setWorshipTeam("");
    setDeacons("");
    setOrderItems(DEFAULT_SERVICE_ORDERS[presetType]);
    setNotes("");
    setDialogOpen(true);
    void navigate({ to: "/cultos", search: {}, replace: true });
  }, [
    navigate,
    search.planDate,
    search.planElder,
    search.planPreacher,
    search.planTitle,
    search.planType,
    user,
  ]);

  const query = useQuery({
    queryKey: ["service-plans", { typeFilter, searchText }],
    enabled: Boolean(user),
    queryFn: () =>
      listServicePlans({
        data: {
          ...(typeFilter !== "all" ? { service_type: typeFilter } : {}),
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof saveServicePlan>[0]["data"]) =>
      saveServicePlan({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service-plans"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(editing ? "Programação atualizada." : "Programação do culto salva.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteServicePlan({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service-plans"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success("Programação excluída.");
      setPendingDelete(null);
      if (viewing?.id === pendingDelete?.id) setViewing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog(presetType: ServiceType = "sabado") {
    setEditing(null);
    setTitle(SERVICE_TYPE_LABELS[presetType]);
    setServiceType(presetType);
    setServiceDate(todayIsoDate());
    setPreacher("");
    setElderOnDuty("");
    setWorshipTeam("");
    setDeacons("");
    setOrderItems(DEFAULT_SERVICE_ORDERS[presetType]);
    setNotes("");
    setDialogOpen(true);
  }

  function openEditDialog(item: ServicePlan) {
    setEditing(item);
    setTitle(item.title);
    const validType = SERVICE_TYPE_VALUES.includes(item.service_type as ServiceType)
      ? (item.service_type as ServiceType)
      : "sabado";
    setServiceType(validType);
    setServiceDate(item.service_date);
    setPreacher(item.preacher);
    setElderOnDuty(item.elder_on_duty);
    setWorshipTeam(item.worship_team);
    setDeacons(item.deacons);
    setOrderItems(item.order_items);
    setNotes(item.notes);
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = servicePlanInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      title,
      service_type: serviceType,
      service_date: serviceDate,
      preacher,
      elder_on_duty: elderOnDuty,
      worship_team: worshipTeam,
      deacons,
      order_items: orderItems,
      notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }
    saveMutation.mutate(parsed.data);
  }

  const rows = query.data ?? [];

  return (
    <div className="page-container space-y-6">
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
            <CalendarRange className="h-3.5 w-3.5" />
            Organização da Igreja
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Ordem do Culto e Escalas
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Planeje a ordem do Culto Divino, Quarta-feira, Domingo ou programas especiais com os
            nomes da escala de plantão.
          </p>
        </div>

        {user && (
          <Button
            onClick={() => openNewDialog("sabado")}
            className="gap-2 self-start rounded-xl sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Planejar culto
          </Button>
        )}
      </div>

      {authLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Planeje a ordem dos cultos e escalas"
          description="Entre na sua conta para montar a sequência do Culto de Sábado, Quarta-feira e programas especiais com escala de pregador, ancião, louvor e diáconos."
          redirectPath="/cultos"
        />
      ) : (
        <>
          <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap self-start rounded-xl bg-muted p-1">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "sabado", label: "Sábado" },
                  { id: "quarta", label: "Quarta" },
                  { id: "domingo", label: "Domingo" },
                  { id: "especial", label: "Especial" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                    typeFilter === tab.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar por culto, pregador ou ancião..."
                className="h-9 rounded-xl bg-card pl-10 text-sm"
              />
            </div>
          </div>

          {query.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-52 rounded-2xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <CalendarRange className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhum culto planejado ainda
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Monte o roteiro do próximo sábado ou culto de quarta com a ordem padrão já pronta
                para editar e imprimir para a plataforma.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button onClick={() => openNewDialog("sabado")} className="gap-2 rounded-xl">
                  <Plus className="h-4 w-4" />
                  Culto de Sábado
                </Button>
                <Button
                  variant="outline"
                  onClick={() => openNewDialog("quarta")}
                  className="gap-2 rounded-xl"
                >
                  <Plus className="h-4 w-4" />
                  Culto de Quarta
                </Button>
              </div>
            </div>
          ) : (
            <div className="no-print grid grid-cols-1 gap-4 md:grid-cols-2">
              {rows.map((item) => {
                const typeLabel =
                  SERVICE_TYPE_LABELS[item.service_type as ServiceType] ?? item.service_type;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {typeLabel}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-gold">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDateBr(item.service_date)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditDialog(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Editar programação"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Excluir programação"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <h2 className="mt-2 font-serif text-lg font-semibold text-foreground">
                        {item.title}
                      </h2>

                      <dl className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                        {item.preacher && (
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Mic2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="truncate">
                              <strong className="text-foreground">Pregador:</strong> {item.preacher}
                            </span>
                          </div>
                        )}
                        {item.elder_on_duty && (
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Shield className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="truncate">
                              <strong className="text-foreground">Ancião:</strong>{" "}
                              {item.elder_on_duty}
                            </span>
                          </div>
                        )}
                        {item.worship_team && (
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Music className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="truncate">
                              <strong className="text-foreground">Louvor:</strong>{" "}
                              {item.worship_team}
                            </span>
                          </div>
                        )}
                        {item.deacons && (
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Users className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="truncate">
                              <strong className="text-foreground">Diáconos:</strong> {item.deacons}
                            </span>
                          </div>
                        )}
                      </dl>

                      {item.order_items && (
                        <p className="mt-3 line-clamp-4 whitespace-pre-wrap rounded-xl bg-muted/45 p-3 text-xs leading-relaxed text-muted-foreground">
                          {item.order_items}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/70 pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setViewing(item)}
                        className="h-8 gap-1.5 rounded-xl text-xs"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Ver ordem / Imprimir
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Printable View Modal */}
      <Dialog
        open={Boolean(viewing)}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
      >
        <DialogContent className="pulpit-print-sheet max-h-[88vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {viewing && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="rounded-full">
                    {SERVICE_TYPE_LABELS[viewing.service_type as ServiceType] ??
                      viewing.service_type}
                  </Badge>
                  <span className="text-xs font-medium text-gold">
                    {formatDateBr(viewing.service_date)}
                  </span>
                </div>
                <DialogTitle className="mt-2 font-serif text-2xl">{viewing.title}</DialogTitle>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/40 p-4 text-sm sm:grid-cols-2">
                {viewing.preacher && (
                  <p>
                    <strong>Pregador:</strong> {viewing.preacher}
                  </p>
                )}
                {viewing.elder_on_duty && (
                  <p>
                    <strong>Ancião de plantão:</strong> {viewing.elder_on_duty}
                  </p>
                )}
                {viewing.worship_team && (
                  <p>
                    <strong>Louvor:</strong> {viewing.worship_team}
                  </p>
                )}
                {viewing.deacons && (
                  <p>
                    <strong>Diáconos:</strong> {viewing.deacons}
                  </p>
                )}
              </div>

              {viewing.order_items && (
                <div className="space-y-2">
                  <h3 className="font-serif text-base font-semibold">Ordem do culto</h3>
                  <div className="pulpit-print-body whitespace-pre-wrap rounded-xl border border-border bg-background p-4 font-serif text-sm leading-7">
                    {viewing.order_items}
                  </div>
                </div>
              )}

              {viewing.notes && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Avisos / Observações
                  </h3>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {viewing.notes}
                  </p>
                </div>
              )}

              <DialogFooter className="no-print">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className="gap-1.5 rounded-xl"
                >
                  <Printer className="h-4 w-4" />
                  Imprimir ordem
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const current = viewing;
                    setViewing(null);
                    openEditDialog(current);
                  }}
                  className="rounded-xl"
                >
                  Editar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar programação do culto" : "Planejar culto e escala"}
            </DialogTitle>
            <DialogDescription>
              Organize quem está escalado e a sequência completa da plataforma.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="service-title">Título do culto</Label>
                <Input
                  id="service-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Culto Divino — Sábado da Família"
                  maxLength={200}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-date">Data</Label>
                <Input
                  id="service-date"
                  type="date"
                  required
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1.5 flex-1 min-w-[180px]">
                <Label htmlFor="service-type">Tipo de culto</Label>
                <select
                  id="service-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as ServiceType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {SERVICE_TYPE_VALUES.map((type) => (
                    <option key={type} value={type}>
                      {SERVICE_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOrderItems(DEFAULT_SERVICE_ORDERS[serviceType])}
                className="rounded-xl text-xs"
              >
                Preencher ordem padrão ({SERVICE_TYPE_LABELS[serviceType]})
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="service-preacher">Pregador</Label>
                <Input
                  id="service-preacher"
                  value={preacher}
                  onChange={(e) => setPreacher(e.target.value)}
                  placeholder="Nome do pregador"
                  maxLength={150}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-elder">Ancião de plantão</Label>
                <Input
                  id="service-elder"
                  value={elderOnDuty}
                  onChange={(e) => setElderOnDuty(e.target.value)}
                  placeholder="Ancião responsável"
                  maxLength={150}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-worship">Louvor / Música especial</Label>
                <Input
                  id="service-worship"
                  value={worshipTeam}
                  onChange={(e) => setWorshipTeam(e.target.value)}
                  placeholder="Equipe de louvor e cantor(a)"
                  maxLength={250}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-deacons">Diáconos / Diaconisas</Label>
                <Input
                  id="service-deacons"
                  value={deacons}
                  onChange={(e) => setDeacons(e.target.value)}
                  placeholder="Equipe de recepção e ofertas"
                  maxLength={250}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="service-order">Ordem do culto</Label>
              <Textarea
                id="service-order"
                rows={8}
                value={orderItems}
                onChange={(e) => setOrderItems(e.target.value)}
                maxLength={10000}
                className="rounded-xl font-serif text-sm leading-6"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="service-notes">Observações e anúncios (opcional)</Label>
              <Textarea
                id="service-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Avisos importantes da igreja, microfones, batismo ou Santa Ceia..."
                maxLength={5000}
                className="rounded-xl"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="rounded-xl"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending} className="gap-2 rounded-xl">
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar programação
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir programação do culto?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; será removida permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (pendingDelete) deleteMutation.mutate(pendingDelete.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
