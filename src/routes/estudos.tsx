import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  BookMarked,
  Calendar,
  Edit3,
  Loader2,
  Plus,
  PlusCircle,
  Search,
  Trash2,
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
  bibleStudyInput,
  computeStudyProgress,
  formatDateBr,
  STUDY_STATUS_LABELS,
  STUDY_STATUS_VALUES,
  type BibleStudy,
  type StudyStatus,
} from "@/lib/ministry";
import {
  deleteBibleStudy,
  incrementBibleStudyLesson,
  listBibleStudies,
  saveBibleStudy,
} from "@/lib/ministry.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/estudos")({
  head: () => ({
    meta: [
      { title: "Estudos Bíblicos — Meu Refúgio" },
      {
        name: "description",
        content:
          "Acompanhe estudantes e interessados na Bíblia, lições concluídas, dúvidas e próximos encontros.",
      },
    ],
  }),
  component: BibleStudiesPage,
});

type FilterStatus = StudyStatus | "all";

function BibleStudiesPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<FilterStatus>("active");
  const [searchText, setSearchText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BibleStudy | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BibleStudy | null>(null);

  const [studentName, setStudentName] = useState("");
  const [seriesName, setSeriesName] = useState("");
  const [currentLesson, setCurrentLesson] = useState("");
  const [completedLessons, setCompletedLessons] = useState("0");
  const [totalLessons, setTotalLessons] = useState("20");
  const [nextMeeting, setNextMeeting] = useState("");
  const [status, setStatus] = useState<StudyStatus>("active");
  const [notes, setNotes] = useState("");

  const query = useQuery({
    queryKey: ["bible-studies", { statusFilter, searchText }],
    enabled: Boolean(user),
    queryFn: () =>
      listBibleStudies({
        data: {
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof saveBibleStudy>[0]["data"]) =>
      saveBibleStudy({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bible-studies"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(editing ? "Estudo atualizado." : "Estudo bíblico registrado.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    },
  });

  const incrementMutation = useMutation({
    mutationFn: (item: BibleStudy) =>
      incrementBibleStudyLesson({
        data: {
          id: item.id,
          completed_lessons: item.completed_lessons,
          total_lessons: item.total_lessons,
        },
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["bible-studies"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(
        updated.status === "completed"
          ? `Parabéns! Série concluída com ${updated.student_name}.`
          : `Progresso atualizado (${updated.completed_lessons} lições).`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível avançar.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBibleStudy({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bible-studies"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success("Estudo excluído.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog() {
    setEditing(null);
    setStudentName("");
    setSeriesName("Ouvindo a Voz de Deus");
    setCurrentLesson("");
    setCompletedLessons("0");
    setTotalLessons("20");
    setNextMeeting("");
    setStatus("active");
    setNotes("");
    setDialogOpen(true);
  }

  function openEditDialog(item: BibleStudy) {
    setEditing(item);
    setStudentName(item.student_name);
    setSeriesName(item.series_name);
    setCurrentLesson(item.current_lesson);
    setCompletedLessons(String(item.completed_lessons));
    setTotalLessons(String(item.total_lessons));
    setNextMeeting(item.next_meeting ?? "");
    const validStatus = STUDY_STATUS_VALUES.includes(item.status as StudyStatus)
      ? (item.status as StudyStatus)
      : "active";
    setStatus(validStatus);
    setNotes(item.notes);
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = bibleStudyInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      student_name: studentName,
      series_name: seriesName,
      current_lesson: currentLesson,
      completed_lessons: Math.max(0, Number.parseInt(completedLessons || "0", 10) || 0),
      total_lessons: Math.max(0, Number.parseInt(totalLessons || "0", 10) || 0),
      next_meeting: nextMeeting || null,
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
            <BookMarked className="h-3.5 w-3.5" />
            Discipulado &amp; Missão
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Acompanhamento de Estudos Bíblicos
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Acompanhe cada interessado, a série estudada, o progresso das lições, dúvidas levantadas
            e o próximo encontro.
          </p>
        </div>

        {user && (
          <Button onClick={openNewDialog} className="gap-2 self-start rounded-xl sm:self-auto">
            <Plus className="h-4 w-4" />
            Novo estudo
          </Button>
        )}
      </div>

      {authLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Acompanhe seus estudos bíblicos"
          description="Entre na sua conta para acompanhar interessados, lições concluídas e dúvidas de cada encontro com segurança e privacidade."
          redirectPath="/estudos"
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex self-start rounded-xl bg-muted p-1">
              {(
                [
                  { id: "active", label: "Em andamento" },
                  { id: "paused", label: "Pausados" },
                  { id: "completed", label: "Concluídos" },
                  { id: "all", label: "Todos" },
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

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar por estudante, série ou lição..."
                className="h-9 rounded-xl bg-card pl-10 text-sm"
              />
            </div>
          </div>

          {query.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-48 rounded-2xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <BookMarked className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhum estudo bíblico registrado
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Cadastre quem está estudando a Bíblia com você ou com sua dupla missionária para
                acompanhar cada passo até o batismo.
              </p>
              <Button onClick={openNewDialog} className="mt-5 gap-2 rounded-xl">
                <Plus className="h-4 w-4" />
                Cadastrar primeiro estudante
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {rows.map((item) => {
                const progress = computeStudyProgress(item.completed_lessons, item.total_lessons);
                const statusLabel = STUDY_STATUS_LABELS[item.status as StudyStatus] ?? item.status;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="secondary"
                            className={cn(
                              "rounded-full text-[11px]",
                              item.status === "completed" &&
                                "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300",
                            )}
                          >
                            {statusLabel}
                          </Badge>
                          {item.series_name && (
                            <span className="text-xs font-medium text-gold">
                              {item.series_name}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditDialog(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Editar estudo"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Excluir estudo"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <h2 className="mt-2 font-serif text-lg font-semibold text-foreground">
                        {item.student_name}
                      </h2>

                      {item.current_lesson && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Lição atual:{" "}
                          <span className="font-medium text-foreground">{item.current_lesson}</span>
                        </p>
                      )}

                      {/* Progress bar */}
                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                          <span>
                            {item.total_lessons > 0
                              ? `${item.completed_lessons} de ${item.total_lessons} lições`
                              : `${item.completed_lessons} lições concluídas`}
                          </span>
                          {item.total_lessons > 0 && <span>{progress}%</span>}
                        </div>
                        {item.total_lessons > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-300"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {item.notes && (
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        {item.next_meeting
                          ? `Próximo encontro: ${formatDateBr(item.next_meeting)}`
                          : "Sem data marcada"}
                      </span>

                      {item.status !== "completed" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={incrementMutation.isPending}
                          onClick={() => incrementMutation.mutate(item)}
                          className="h-8 gap-1.5 rounded-xl text-xs"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-primary" />
                          +1 lição
                        </Button>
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
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar estudo bíblico" : "Novo estudo bíblico"}
            </DialogTitle>
            <DialogDescription>
              Acompanhe a caminhada de fé de cada estudante de forma organizada e privada.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="study-student">Nome do estudante</Label>
                <Input
                  id="study-student"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Ex.: Carlos e Ana"
                  maxLength={200}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="study-series">Série / Guia de estudo</Label>
                <Input
                  id="study-series"
                  value={seriesName}
                  onChange={(e) => setSeriesName(e.target.value)}
                  placeholder="Ex.: Ouvindo a Voz de Deus"
                  maxLength={200}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="study-lesson">Lição ou tema atual</Label>
              <Input
                id="study-lesson"
                value={currentLesson}
                onChange={(e) => setCurrentLesson(e.target.value)}
                placeholder="Ex.: Lição 5 — O Sábado do Senhor"
                maxLength={200}
                className="rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="study-done">Concluídas</Label>
                <Input
                  id="study-done"
                  type="number"
                  min={0}
                  max={500}
                  value={completedLessons}
                  onChange={(e) => setCompletedLessons(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="study-total">Total</Label>
                <Input
                  id="study-total"
                  type="number"
                  min={0}
                  max={500}
                  value={totalLessons}
                  onChange={(e) => setTotalLessons(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="study-next">Próximo encontro</Label>
                <Input
                  id="study-next"
                  type="date"
                  value={nextMeeting}
                  onChange={(e) => setNextMeeting(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="study-status">Situação</Label>
              <select
                id="study-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as StudyStatus)}
                className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {STUDY_STATUS_VALUES.map((st) => (
                  <option key={st} value={st}>
                    {STUDY_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="study-notes">Dúvidas levantadas e anotações</Label>
              <Textarea
                id="study-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Perguntas feitas no último encontro, decisões, pedidos de oração..."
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
                Salvar estudo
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
            <AlertDialogTitle>Excluir estudo bíblico?</AlertDialogTitle>
            <AlertDialogDescription>
              O acompanhamento de &ldquo;{pendingDelete?.student_name}&rdquo; será removido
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
