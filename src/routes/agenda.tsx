import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarRange,
  Clock,
  Download,
  Edit3,
  Feather,
  FileUp,
  Loader2,
  MapPin,
  Mic2,
  Plus,
  Printer,
  Search,
  Shield,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PdfAgendaImportDialog } from "@/components/pdf-agenda-import-dialog";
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
  churchEventInput,
  downloadAgendaIcs,
  EVENT_TYPE_LABELS,
  EVENT_TYPE_VALUES,
  formatEventDateRange,
  groupEventsByMonth,
  inferServiceTypeFromEvent,
  MONTH_NAMES_PT,
  type ChurchEvent,
  type ChurchEventType,
} from "@/lib/agenda";
import { deleteChurchEvent, listChurchEvents, saveChurchEvent } from "@/lib/agenda.functions";
import { todayIsoDate } from "@/lib/ministry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda Anual e Escala — Meu Refúgio" },
      {
        name: "description",
        content:
          "Organize a escala anual de pregadores e os eventos da igreja com importação de PDF e exportação para calendário.",
      },
    ],
  }),
  component: AgendaPage,
});

function badgeStyleForEventType(type: string): string {
  switch (type) {
    case "escala":
      return "bg-amber-50 text-amber-900 border-amber-200/70 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/50";
    case "santa_ceia":
      return "bg-rose-50 text-rose-900 border-rose-200/70 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800/50";
    case "semana_oracao":
      return "bg-lavender text-lavender-foreground border-lavender-foreground/20";
    case "sabado_especial":
      return "bg-secondary text-secondary-foreground";
    case "reuniao":
      return "bg-muted text-foreground";
    default:
      return "bg-secondary/70 text-foreground";
  }
}

function AgendaPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number | "all">(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | "all">("all");
  const [typeFilter, setTypeFilter] = useState<ChurchEventType | "all">("all");
  const [upcomingOnly, setUpcomingOnly] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [importOpen, setImportOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ChurchEvent | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ChurchEvent | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<ChurchEventType>("escala");
  const [eventDate, setEventDate] = useState(todayIsoDate);
  const [endDate, setEndDate] = useState("");
  const [eventTime, setEventTime] = useState("09:00");
  const [preacher, setPreacher] = useState("");
  const [elderOnDuty, setElderOnDuty] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const yearOptions = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];

  const query = useQuery({
    queryKey: [
      "church-events",
      { selectedYear, selectedMonth, typeFilter, upcomingOnly, searchText },
    ],
    enabled: Boolean(user),
    queryFn: () =>
      listChurchEvents({
        data: {
          ...(selectedYear !== "all" ? { year: selectedYear } : {}),
          ...(selectedYear !== "all" && selectedMonth !== "all" ? { month: selectedMonth } : {}),
          ...(typeFilter !== "all" ? { event_type: typeFilter } : {}),
          upcomingOnly,
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof saveChurchEvent>[0]["data"]) =>
      saveChurchEvent({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["church-events"] });
      queryClient.invalidateQueries({ queryKey: ["upcoming-events-count"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success(editing ? "Compromisso atualizado." : "Compromisso adicionado à agenda.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteChurchEvent({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["church-events"] });
      queryClient.invalidateQueries({ queryKey: ["upcoming-events-count"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success("Compromisso excluído da agenda.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog() {
    setEditing(null);
    setTitle("");
    setEventType("escala");
    setEventDate(todayIsoDate());
    setEndDate("");
    setEventTime("09:00");
    setPreacher("");
    setElderOnDuty("");
    setLocation("");
    setNotes("");
    setDialogOpen(true);
  }

  function openEditDialog(item: ChurchEvent) {
    setEditing(item);
    setTitle(item.title);
    const validType = EVENT_TYPE_VALUES.includes(item.event_type as ChurchEventType)
      ? (item.event_type as ChurchEventType)
      : "evento";
    setEventType(validType);
    setEventDate(item.event_date);
    setEndDate(item.end_date ?? "");
    setEventTime(item.event_time);
    setPreacher(item.preacher);
    setElderOnDuty(item.elder_on_duty);
    setLocation(item.location);
    setNotes(item.notes);
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = churchEventInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      title,
      event_type: eventType,
      event_date: eventDate,
      end_date: endDate || null,
      event_time: eventTime,
      preacher,
      elder_on_duty: elderOnDuty,
      location,
      notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }
    saveMutation.mutate(parsed.data);
  }

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const grouped = useMemo(() => groupEventsByMonth(rows), [rows]);
  const today = todayIsoDate();

  function handleExportIcs() {
    if (rows.length === 0) {
      toast.info("Não há compromissos listados para exportar.");
      return;
    }
    const label = selectedYear === "all" ? "completa" : String(selectedYear);
    downloadAgendaIcs(rows, `agenda-igreja-${label}.ics`);
    toast.success("Arquivo .ics exportado! Você pode importar no Google Agenda ou celular.");
  }

  return (
    <div className="page-container space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
            <CalendarDays className="h-3.5 w-3.5" />
            Planejamento Anual
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Agenda Anual e Escala de Pregadores
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Reúna os eventos da igreja e a escala de pregações do ano em um só lugar — importe
            direto de PDF, foto ou print do WhatsApp e exporte para o calendário do celular.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
              className="gap-1.5 rounded-xl"
            >
              <FileUp className="h-4 w-4 text-primary" />
              Importar PDF / Imagem
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportIcs}
              disabled={rows.length === 0}
              className="gap-1.5 rounded-xl"
              title="Exportar para Google Agenda, Apple Calendar ou Outlook"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Exportar .ics</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 rounded-xl"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </Button>
            <Button onClick={openNewDialog} size="sm" className="gap-1.5 rounded-xl">
              <Plus className="h-4 w-4" />
              Novo evento
            </Button>
          </div>
        )}
      </div>

      {/* Print-only header */}
      <div className="hidden print:mb-4 print:block print:border-b print:border-black/20 print:pb-3">
        <p className="text-xs font-semibold tracking-widest text-neutral-600 uppercase">
          Meu Refúgio • Agenda Anual e Escala de Pregadores
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-black">
          {selectedYear === "all" ? "Todos os anos" : `Ano ${selectedYear}`}
          {selectedMonth !== "all" && selectedYear !== "all"
            ? ` — ${MONTH_NAMES_PT[selectedMonth - 1]}`
            : ""}
        </h1>
      </div>

      {authLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Sua agenda anual e escala de pregadores"
          description="Entre na sua conta para importar o PDF do calendário anual da igreja e da escala de pregações, pesquisar por pregador e exportar para o celular."
          redirectPath="/agenda"
        />
      ) : (
        <>
          {/* Filters */}
          <div className="no-print space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={String(selectedYear)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "all") {
                      setSelectedYear("all");
                      setSelectedMonth("all");
                    } else {
                      setSelectedYear(Number.parseInt(val, 10));
                    }
                  }}
                  aria-label="Filtrar por ano"
                  className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
                >
                  {yearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      Ano {yr}
                    </option>
                  ))}
                  <option value="all">Todos os anos</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as ChurchEventType | "all")}
                  aria-label="Filtrar por tipo de evento"
                  className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground"
                >
                  <option value="all">Todos os tipos</option>
                  {EVENT_TYPE_VALUES.map((type) => (
                    <option key={type} value={type}>
                      {EVENT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  size="sm"
                  variant={upcomingOnly ? "secondary" : "outline"}
                  onClick={() => setUpcomingOnly((prev) => !prev)}
                  className="h-9 rounded-xl text-xs"
                >
                  {upcomingOnly ? "Mostrando próximos" : "Somente próximos"}
                </Button>
              </div>

              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Buscar por pregador, evento ou local..."
                  className="h-9 rounded-xl bg-card pl-10 text-sm"
                />
              </div>
            </div>

            {/* Month quick pills */}
            {selectedYear !== "all" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMonth("all")}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    selectedMonth === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/70 text-muted-foreground hover:text-foreground",
                  )}
                >
                  Ano todo
                </button>
                {MONTH_NAMES_PT.map((name, idx) => {
                  const monthNum = idx + 1;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedMonth(monthNum)}
                      className={cn(
                        "cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                        selectedMonth === monthNum
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted/70 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {name.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Events Timeline Grouped by Month */}
          {query.isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-28 rounded-2xl" />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <CalendarDays className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhum evento ou escala neste período
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Adicione manualmente a escala de pregadores e os sábados especiais ou importe direto
                do PDF do calendário anual da sua igreja.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button onClick={() => setImportOpen(true)} className="gap-2 rounded-xl">
                  <FileUp className="h-4 w-4" />
                  Importar PDF ou Imagem
                </Button>
                <Button variant="outline" onClick={openNewDialog} className="gap-2 rounded-xl">
                  <Plus className="h-4 w-4" />
                  Adicionar manualmente
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {grouped.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-border/80 pb-2">
                    <h2 className="font-serif text-xl font-semibold text-foreground">
                      {group.label}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "compromisso" : "compromissos"}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((ev) => {
                      const typeLabel =
                        EVENT_TYPE_LABELS[ev.event_type as ChurchEventType] ?? ev.event_type;
                      const isPast = (ev.end_date || ev.event_date) < today;
                      const dayNum = ev.event_date.slice(8, 10);
                      const monthIdx = Number.parseInt(ev.event_date.slice(5, 7), 10) - 1;
                      const monthShort = (MONTH_NAMES_PT[monthIdx] ?? "").slice(0, 3).toUpperCase();

                      return (
                        <article
                          key={ev.id}
                          className={cn(
                            "pulpit-print-sheet flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:flex-row sm:items-start",
                            isPast && "opacity-75",
                          )}
                        >
                          {/* Date tile */}
                          <div className="flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-secondary/70 text-primary">
                            <span className="text-[10px] font-semibold tracking-wider">
                              {monthShort}
                            </span>
                            <span className="font-serif text-xl leading-none font-bold">
                              {dayNum}
                            </span>
                          </div>

                          {/* Content */}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "rounded-full text-[11px]",
                                    badgeStyleForEventType(ev.event_type),
                                  )}
                                >
                                  {typeLabel}
                                </Badge>
                                <span className="text-xs font-medium text-gold">
                                  {formatEventDateRange(ev.event_date, ev.end_date)}
                                </span>
                                {ev.event_time && (
                                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                    <Clock className="h-3 w-3" />
                                    {ev.event_time}
                                  </span>
                                )}
                              </div>

                              <div className="no-print flex items-center gap-1">
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 gap-1 rounded-lg px-2 text-xs text-primary hover:bg-secondary"
                                  title="Abrir editor de sermão já com este título"
                                >
                                  <Link to="/escrever" search={{ kind: "sermon", title: ev.title }}>
                                    <Feather className="h-3.5 w-3.5" />
                                    <span className="hidden md:inline">Preparar sermão</span>
                                  </Link>
                                </Button>
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 gap-1 rounded-lg px-2 text-xs text-foreground hover:bg-muted"
                                  title="Planejar ordem do culto e escala com os dados deste evento"
                                >
                                  <Link
                                    to="/cultos"
                                    search={{
                                      planTitle: ev.title,
                                      planDate: ev.event_date,
                                      planType: inferServiceTypeFromEvent(
                                        ev.event_date,
                                        ev.event_type,
                                      ),
                                      ...(ev.preacher ? { planPreacher: ev.preacher } : {}),
                                      ...(ev.elder_on_duty ? { planElder: ev.elder_on_duty } : {}),
                                    }}
                                  >
                                    <CalendarRange className="h-3.5 w-3.5 text-primary" />
                                    <span className="hidden xl:inline">Planejar culto</span>
                                  </Link>
                                </Button>
                                <button
                                  type="button"
                                  onClick={() => openEditDialog(ev)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                                  aria-label="Editar evento"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete(ev)}
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  aria-label="Excluir evento"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            <h3 className="mt-1.5 font-serif text-lg font-semibold text-foreground">
                              {ev.title}
                            </h3>

                            {(ev.preacher || ev.elder_on_duty || ev.location) && (
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                                {ev.preacher && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <Mic2 className="h-4 w-4 text-primary" />
                                    <span className="text-xs font-medium text-muted-foreground">
                                      Pregador:
                                    </span>
                                    <strong className="text-[15px] font-bold text-foreground">
                                      {ev.preacher}
                                    </strong>
                                  </span>
                                )}
                                {ev.elder_on_duty && (
                                  <span className="inline-flex items-center gap-1">
                                    <Shield className="h-3.5 w-3.5 text-primary" />
                                    <strong className="text-foreground">Ancião:</strong>{" "}
                                    {ev.elder_on_duty}
                                  </span>
                                )}
                                {ev.location && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 text-primary" />
                                    {ev.location}
                                  </span>
                                )}
                              </div>
                            )}

                            {ev.notes && (
                              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                                {ev.notes}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {/* PDF Import Dialog */}
      <PdfAgendaImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        defaultYear={selectedYear === "all" ? currentYear : selectedYear}
      />

      {/* Create / Edit Single Event Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar evento ou escala" : "Novo evento ou escala"}
            </DialogTitle>
            <DialogDescription>
              Salve compromissos da igreja e escalas de pregadores na sua agenda privada.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ev-title">Título do evento ou culto</Label>
              <Input
                id="ev-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Culto Divino / Impacto Esperança / Semana Santa"
                maxLength={200}
                className="rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-type">Tipo</Label>
                <select
                  id="ev-type"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as ChurchEventType)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {EVENT_TYPE_VALUES.map((type) => (
                    <option key={type} value={type}>
                      {EVENT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-time">Horário (opcional)</Label>
                <Input
                  id="ev-time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  placeholder="Ex.: 09:00 ou 19:30"
                  maxLength={40}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-date">Data inicial</Label>
                <Input
                  id="ev-date"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-end">Data final (opcional)</Label>
                <Input
                  id="ev-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-preacher">Pregador (opcional)</Label>
                <Input
                  id="ev-preacher"
                  value={preacher}
                  onChange={(e) => setPreacher(e.target.value)}
                  placeholder="Ex.: Pr. Lucas / Anc. Gustavo"
                  maxLength={150}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-elder">Ancião de plantão (opcional)</Label>
                <Input
                  id="ev-elder"
                  value={elderOnDuty}
                  onChange={(e) => setElderOnDuty(e.target.value)}
                  placeholder="Nome do ancião"
                  maxLength={150}
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ev-location">Igreja ou local (opcional)</Label>
              <Input
                id="ev-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex.: IASD Central / Distrito"
                maxLength={200}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ev-notes">Observações ou tema (opcional)</Label>
              <Textarea
                id="ev-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tema sugerido, detalhes do programa ou recados..."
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
                Salvar compromisso
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir compromisso da agenda?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; será removido permanentemente da sua agenda.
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
