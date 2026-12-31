import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RotateCcw,
  Search,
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
  formatDateBr,
  isFollowUpDue,
  pastoralVisitInput,
  todayIsoDate,
  VISIT_TYPE_LABELS,
  VISIT_TYPE_VALUES,
  type PastoralVisit,
  type VisitType,
} from "@/lib/ministry";
import {
  deletePastoralVisit,
  listPastoralVisits,
  savePastoralVisit,
  toggleVisitStatus,
} from "@/lib/ministry.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/visitas")({
  head: () => ({
    meta: [
      { title: "Visitação Pastoral — Meu Refúgio" },
      {
        name: "description",
        content:
          "Agenda confidencial de visitas a famílias, enfermos, idosos, interessados e membros afastados.",
      },
    ],
  }),
  component: PastoralVisitsPage,
});

type FilterStatus = "planned" | "completed" | "all";

function PastoralVisitsPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<FilterStatus>("planned");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PastoralVisit | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PastoralVisit | null>(null);

  const [personName, setPersonName] = useState("");
  const [visitType, setVisitType] = useState<VisitType>("familia");
  const [visitDate, setVisitDate] = useState(todayIsoDate);
  const [followUpDate, setFollowUpDate] = useState("");
  const [status, setStatus] = useState<"planned" | "completed">("planned");
  const [notes, setNotes] = useState("");

  const query = useQuery({
    queryKey: ["pastoral-visits", { statusFilter, typeFilter, searchText }],
    enabled: Boolean(user),
    queryFn: () =>
      listPastoralVisits({
        data: {
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          ...(typeFilter !== "all" ? { visit_type: typeFilter } : {}),
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof savePastoralVisit>[0]["data"]) =>
      savePastoralVisit({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pastoral-visits"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success(editing ? "Visita atualizada." : "Visita registrada na sua agenda.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar a visita.");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (item: PastoralVisit) =>
      toggleVisitStatus({
        data: { id: item.id, status: item.status === "completed" ? "planned" : "completed" },
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["pastoral-visits"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success(
        updated.status === "completed"
          ? "Visita marcada como realizada."
          : "Visita movida para planejadas.",
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar a visita.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deletePastoralVisit({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pastoral-visits"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success("Visita excluída.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog() {
    setEditing(null);
    setPersonName("");
    setVisitType("familia");
    setVisitDate(todayIsoDate());
    setFollowUpDate("");
    setStatus("planned");
    setNotes("");
    setDialogOpen(true);
  }

  function openEditDialog(item: PastoralVisit) {
    setEditing(item);
    setPersonName(item.person_name);
    const validType = VISIT_TYPE_VALUES.includes(item.visit_type as VisitType)
      ? (item.visit_type as VisitType)
      : "familia";
    setVisitType(validType);
    setVisitDate(item.visit_date);
    setFollowUpDate(item.follow_up_date ?? "");
    setStatus(item.status === "completed" ? "completed" : "planned");
    setNotes(item.notes);
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = pastoralVisitInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      person_name: personName,
      visit_type: visitType,
      visit_date: visitDate,
      follow_up_date: followUpDate || null,
      status,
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
            <Users className="h-3.5 w-3.5" />
            Cuidado Pastoral
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Agenda de Visitação Pastoral
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Organize visitas a famílias, enfermos, idosos, interessados e irmãos afastados com
            anotações confidenciais e lembretes de retorno.
          </p>
        </div>

        {user && (
          <Button onClick={openNewDialog} className="gap-2 self-start rounded-xl sm:self-auto">
            <Plus className="h-4 w-4" />
            Agendar / registrar visita
          </Button>
        )}
      </div>

      {authLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Sua agenda confidencial de visitação"
          description="Entre na sua conta para planejar visitas pastorais, guardar observações reservadas e acompanhar retornos às famílias da igreja."
          redirectPath="/visitas"
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-muted p-1">
                {(
                  [
                    { id: "planned", label: "Planejadas" },
                    { id: "completed", label: "Realizadas" },
                    { id: "all", label: "Todas" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                      statusFilter === tab.id
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filtrar por tipo de visita"
                className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
              >
                <option value="all">Todos os tipos</option>
                {VISIT_TYPE_VALUES.map((type) => (
                  <option key={type} value={type}>
                    {VISIT_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar por pessoa, família ou anotação..."
                className="h-9 rounded-xl bg-card pl-10 text-sm"
              />
            </div>
          </div>

          {query.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <Users className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhuma visita encontrada
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Registre a próxima visita pastoral para lembrar de acompanhar enfermos, idosos,
                novos amigos e famílias da igreja.
              </p>
              <Button onClick={openNewDialog} className="mt-5 gap-2 rounded-xl">
                <Plus className="h-4 w-4" />
                Agendar primeira visita
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {rows.map((item) => {
                const isDone = item.status === "completed";
                const typeLabel =
                  VISIT_TYPE_LABELS[item.visit_type as VisitType] ?? item.visit_type;
                const due = isFollowUpDue(item.follow_up_date);

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {typeLabel}
                          </Badge>
                          {isDone ? (
                            <Badge className="rounded-full bg-emerald-600/15 text-[11px] text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-300">
                              Realizada
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="rounded-full text-[11px] text-muted-foreground"
                            >
                              Planejada
                            </Badge>
                          )}
                          {item.follow_up_date && due && (
                            <Badge className="gap-1 rounded-full bg-amber-500/15 text-[11px] text-amber-800 hover:bg-amber-500/20 dark:text-amber-300">
                              <CalendarClock className="h-3 w-3" />
                              Retorno pendente
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditDialog(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Editar visita"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Excluir visita"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <h2 className="mt-2.5 font-serif text-lg font-semibold text-foreground">
                        {item.person_name}
                      </h2>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                          Visita: {formatDateBr(item.visit_date)}
                        </span>
                        {item.follow_up_date && (
                          <span className="inline-flex items-center gap-1 text-gold">
                            <CalendarClock className="h-3.5 w-3.5" />
                            Retorno: {formatDateBr(item.follow_up_date)}
                          </span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-end border-t border-border/70 pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant={isDone ? "ghost" : "outline"}
                        disabled={toggleMutation.isPending}
                        onClick={() => toggleMutation.mutate(item)}
                        className="h-8 gap-1.5 rounded-xl text-xs"
                      >
                        {isDone ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reabrir como planejada
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                            Marcar realizada
                          </>
                        )}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar visita pastoral" : "Nova visita pastoral"}
            </DialogTitle>
            <DialogDescription>
              Anotações confidenciais acessíveis apenas na sua conta.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="visit-person">Pessoa ou família</Label>
                <Input
                  id="visit-person"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Ex.: Família Oliveira"
                  maxLength={200}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="visit-type">Tipo de visita</Label>
                <select
                  id="visit-type"
                  value={visitType}
                  onChange={(e) => setVisitType(e.target.value as VisitType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {VISIT_TYPE_VALUES.map((type) => (
                    <option key={type} value={type}>
                      {VISIT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="visit-date">Data da visita</Label>
                <Input
                  id="visit-date"
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="visit-followup">Lembrete de retorno</Label>
                <Input
                  id="visit-followup"
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="visit-status">Situação</Label>
                <select
                  id="visit-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "planned" | "completed")}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  <option value="planned">Planejada</option>
                  <option value="completed">Realizada</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visit-notes">Anotações pastorais (opcional)</Label>
              <Textarea
                id="visit-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Assuntos conversados, texto bíblico lido, pedidos ou necessidades..."
                maxLength={8000}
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
                Salvar visita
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
            <AlertDialogTitle>Excluir registro de visita?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro de &ldquo;{pendingDelete?.person_name}&rdquo; será excluído
              permanentemente.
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
