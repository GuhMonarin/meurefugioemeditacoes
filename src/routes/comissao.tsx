import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Calendar, Edit3, Landmark, Loader2, Plus, Printer, Search, Trash2 } from "lucide-react";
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
  BOARD_MEETING_TYPE_LABELS,
  BOARD_MEETING_TYPE_VALUES,
  BOARD_STATUS_LABELS,
  BOARD_STATUS_VALUES,
  boardNoteInput,
  formatDateBr,
  todayIsoDate,
  type BoardMeetingType,
  type BoardNote,
  type BoardStatus,
} from "@/lib/ministry";
import { deleteBoardNote, listBoardNotes, saveBoardNote } from "@/lib/ministry.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/comissao")({
  head: () => ({
    meta: [
      { title: "Comissão e Pautas — Meu Refúgio" },
      {
        name: "description",
        content:
          "Organize pautas para a Comissão da Igreja e Reunião de Anciãos, decisões tomadas e pendências sob sua responsabilidade.",
      },
    ],
  }),
  component: BoardNotesPage,
});

type FilterStatus = BoardStatus | "all";

function BoardNotesPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<FilterStatus>("open");
  const [meetingFilter, setMeetingFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BoardNote | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BoardNote | null>(null);

  const [title, setTitle] = useState("");
  const [meetingType, setMeetingType] = useState<BoardMeetingType>("comissao");
  const [meetingDate, setMeetingDate] = useState(todayIsoDate);
  const [status, setStatus] = useState<BoardStatus>("open");
  const [agenda, setAgenda] = useState("");
  const [decisions, setDecisions] = useState("");

  const query = useQuery({
    queryKey: ["board-notes", { statusFilter, meetingFilter, searchText }],
    enabled: Boolean(user),
    queryFn: () =>
      listBoardNotes({
        data: {
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          ...(meetingFilter !== "all" ? { meeting_type: meetingFilter as BoardMeetingType } : {}),
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof saveBoardNote>[0]["data"]) =>
      saveBoardNote({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-notes"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(editing ? "Pauta atualizada." : "Pauta salva na sua conta.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar a pauta.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBoardNote({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-notes"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success("Pauta excluída.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog() {
    setEditing(null);
    setTitle("");
    setMeetingType("comissao");
    setMeetingDate(todayIsoDate());
    setStatus("open");
    setAgenda("");
    setDecisions("");
    setDialogOpen(true);
  }

  function openEditDialog(item: BoardNote) {
    setEditing(item);
    setTitle(item.title);
    const validType = BOARD_MEETING_TYPE_VALUES.includes(item.meeting_type as BoardMeetingType)
      ? (item.meeting_type as BoardMeetingType)
      : "comissao";
    const validStatus = BOARD_STATUS_VALUES.includes(item.status as BoardStatus)
      ? (item.status as BoardStatus)
      : "open";
    setMeetingType(validType);
    setMeetingDate(item.meeting_date);
    setStatus(validStatus);
    setAgenda(item.agenda);
    setDecisions(item.decisions);
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = boardNoteInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      title,
      meeting_type: meetingType,
      meeting_date: meetingDate,
      status,
      agenda,
      decisions,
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
            <Landmark className="h-3.5 w-3.5" />
            Liderança Local
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Comissão e Reunião de Anciãos
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Anote assuntos para levar à Comissão da Igreja, registre decisões tomadas e acompanhe
            pendências sob sua responsabilidade.
          </p>
        </div>

        {user && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 rounded-xl"
            >
              <Printer className="h-4 w-4" />
              Imprimir
            </Button>
            <Button onClick={openNewDialog} className="gap-2 rounded-xl">
              <Plus className="h-4 w-4" />
              Nova pauta
            </Button>
          </div>
        )}
      </div>

      {authLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Suas pautas da Comissão e Anciãos"
          description="Entre na sua conta para organizar pautas de reunião, votos, encaminhamentos e tarefas pendentes em um espaço privado."
          redirectPath="/comissao"
        />
      ) : (
        <>
          <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-muted p-1">
                {(
                  [
                    { id: "open", label: "Em aberto" },
                    { id: "decided", label: "Decididas" },
                    { id: "done", label: "Concluídas" },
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
                value={meetingFilter}
                onChange={(e) => setMeetingFilter(e.target.value)}
                aria-label="Filtrar por tipo de reunião"
                className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
              >
                <option value="all">Todas reuniões</option>
                {BOARD_MEETING_TYPE_VALUES.map((type) => (
                  <option key={type} value={type}>
                    {BOARD_MEETING_TYPE_LABELS[type]}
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
                placeholder="Buscar por assunto, pauta ou decisão..."
                className="h-9 rounded-xl bg-card pl-10 text-sm"
              />
            </div>
          </div>

          {query.isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <Landmark className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhuma pauta registrada
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Anote os pontos para a próxima Comissão da Igreja ou Reunião de Anciãos e mantenha
                as decisões organizadas.
              </p>
              <Button onClick={openNewDialog} className="mt-5 gap-2 rounded-xl">
                <Plus className="h-4 w-4" />
                Criar primeira pauta
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {rows.map((item) => {
                const meetingLabel =
                  BOARD_MEETING_TYPE_LABELS[item.meeting_type as BoardMeetingType] ??
                  item.meeting_type;
                const statusLabel = BOARD_STATUS_LABELS[item.status as BoardStatus] ?? item.status;

                return (
                  <article
                    key={item.id}
                    className="pulpit-print-sheet rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          {meetingLabel}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-full text-[11px]",
                            item.status === "done" &&
                              "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
                            item.status === "decided" &&
                              "border-primary/30 bg-secondary text-primary",
                          )}
                        >
                          {statusLabel}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-gold">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDateBr(item.meeting_date)}
                        </span>
                      </div>

                      <div className="no-print flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditDialog(item)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label="Editar pauta"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(item)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Excluir pauta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <h2 className="mt-2 font-serif text-lg font-semibold text-foreground">
                      {item.title}
                    </h2>

                    <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                      {item.agenda && (
                        <div className="rounded-xl bg-muted/45 p-3.5">
                          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                            Pontos de pauta
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                            {item.agenda}
                          </p>
                        </div>
                      )}
                      {item.decisions && (
                        <div className="rounded-xl border border-primary/15 bg-secondary/35 p-3.5">
                          <p className="text-[11px] font-semibold tracking-wide text-primary uppercase">
                            Decisões e encaminhamentos
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                            {item.decisions}
                          </p>
                        </div>
                      )}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar pauta" : "Nova pauta de reunião"}
            </DialogTitle>
            <DialogDescription>
              Registre os pontos a tratar e as decisões tomadas de forma organizada e privada.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="board-title">Assunto / Título da reunião</Label>
              <Input
                id="board-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Comissão Ordinária — Planejamento do Trimestre"
                maxLength={200}
                className="rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="board-type">Tipo de reunião</Label>
                <select
                  id="board-type"
                  value={meetingType}
                  onChange={(e) => setMeetingType(e.target.value as BoardMeetingType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {BOARD_MEETING_TYPE_VALUES.map((type) => (
                    <option key={type} value={type}>
                      {BOARD_MEETING_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-date">Data</Label>
                <Input
                  id="board-date"
                  type="date"
                  required
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="board-status">Situação</Label>
                <select
                  id="board-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BoardStatus)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {BOARD_STATUS_VALUES.map((st) => (
                    <option key={st} value={st}>
                      {BOARD_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="board-agenda">Pontos de pauta</Label>
              <Textarea
                id="board-agenda"
                rows={5}
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
                placeholder="- Escala de Santa Ceia&#10;- Visitas às famílias novas&#10;- Cronograma da Semana de Oração"
                maxLength={10000}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="board-decisions">Decisões e pendências (opcional)</Label>
              <Textarea
                id="board-decisions"
                rows={5}
                value={decisions}
                onChange={(e) => setDecisions(e.target.value)}
                placeholder="Votos aprovados, responsáveis e prazos..."
                maxLength={10000}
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
                Salvar pauta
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
            <AlertDialogTitle>Excluir pauta?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; será removida permanentemente da sua conta.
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
