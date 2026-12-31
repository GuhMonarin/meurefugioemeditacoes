import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Clock,
  Feather,
  FileText,
  HeartHandshake,
  Landmark,
  Lock,
  Mic2,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import heroAsset from "@/assets/refugio-hills.asset.json";
import { DocumentCard } from "@/components/document-card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { getUserDisplayName, useAuth } from "@/hooks/use-auth";
import {
  EVENT_TYPE_LABELS,
  formatEventDateRange,
  inferServiceTypeFromEvent,
  type ChurchEventType,
} from "@/lib/agenda";
import { getUpcomingEventsCount, getWeeklyOverview } from "@/lib/agenda.functions";
import { examples, MINISTRY_TEMPLATES, type Document } from "@/lib/documents";
import {
  deleteDocument,
  getDocumentCounts,
  listDocuments,
  toggleFavoriteDocument,
} from "@/lib/documents.functions";
import { formatDateBr, isFollowUpDue, VISIT_TYPE_LABELS, type VisitType } from "@/lib/ministry";
import { getMinistrySummary } from "@/lib/ministry.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Meu Refúgio — Meditações Bíblicas e Sermões" },
      {
        name: "description",
        content:
          "Um espaço sereno e privado para meditar na Palavra, registrar reflexões pessoais e preparar sermões com propósito.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [heroImageError, setHeroImageError] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null);

  const countsQuery = useQuery({
    queryKey: ["document-counts"],
    enabled: Boolean(user),
    queryFn: () => getDocumentCounts(),
  });

  const ministryQuery = useQuery({
    queryKey: ["ministry-summary"],
    enabled: Boolean(user),
    queryFn: () => getMinistrySummary(),
  });

  const upcomingEventsQuery = useQuery({
    queryKey: ["upcoming-events-count"],
    enabled: Boolean(user),
    queryFn: () => getUpcomingEventsCount(),
  });

  const weeklyQuery = useQuery({
    queryKey: ["weekly-overview"],
    enabled: Boolean(user),
    queryFn: () => getWeeklyOverview(),
  });

  const recentQuery = useQuery({
    queryKey: ["documents", { kind: "all", q: "", favorite: false, page: 1 }],
    enabled: Boolean(user),
    queryFn: () =>
      listDocuments({
        data: { q: "", favorite: false, page: 1 },
      }),
  });

  const favoriteMutation = useMutation({
    mutationFn: (doc: Document) =>
      toggleFavoriteDocument({ data: { id: doc.id, favorite: !doc.favorite } }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["document-counts"] });
      toast.success(updated.favorite ? "Adicionado aos favoritos." : "Removido dos favoritos.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar favorito.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDocument({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["document-counts"] });
      toast.success("Texto excluído com sucesso.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir este texto.");
    },
  });

  const displayName = getUserDisplayName(user);
  const recentDocs = (recentQuery.data?.rows ?? []).slice(0, 6);

  return (
    <div className="page-container space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-[#324a35] via-[#486b47] to-[#2a3f2d] text-hero-foreground shadow-sm">
        {!heroImageError && (
          <img
            src={heroAsset.url}
            alt=""
            aria-hidden="true"
            onError={() => setHeroImageError(true)}
            className="hero-image absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="hero-shade relative z-10 px-7 py-10 sm:px-11 sm:py-14">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-medium tracking-wide text-hero-foreground backdrop-blur-xs">
            <BookOpen className="h-3.5 w-3.5" />
            Meu Refúgio
          </p>

          <h1 className="mt-4 max-w-2xl font-serif text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            {user
              ? `Paz seja contigo, ${displayName}.`
              : "Um espaço sereno para meditar na Palavra e preparar sermões."}
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-hero-foreground/90 sm:text-base">
            {user
              ? "Organize suas meditações pessoais, estruture mensagens com clareza e conte com ajuda de IA apenas quando você escolher."
              : "Registre reflexões bíblicas no seu ritmo, estruture seus sermões com propósito e guarde tudo em uma biblioteca privada só sua."}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              className="gap-2 rounded-xl bg-white text-[#2a3f2d] hover:bg-white/90"
            >
              <Link to="/escrever" search={{ kind: "meditation" }}>
                <Feather className="h-4 w-4" />
                Nova meditação
              </Link>
            </Button>

            <Button
              asChild
              size="lg"
              variant="outline"
              className="gap-2 rounded-xl border-white/35 bg-white/10 text-hero-foreground backdrop-blur-xs hover:bg-white/20 hover:text-hero-foreground"
            >
              <Link to="/escrever" search={{ kind: "sermon" }}>
                <Mic2 className="h-4 w-4" />
                Novo sermão
              </Link>
            </Button>

            {!authLoading && !user && (
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="gap-1.5 rounded-xl text-hero-foreground hover:bg-white/15 hover:text-hero-foreground"
              >
                <Link to="/entrar">
                  Entrar na minha conta
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Signed-in Library Overview */}
      {authLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : user ? (
        <>
          <section
            aria-label="Resumo da sua biblioteca"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Link
              to="/meditacoes"
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">Meditações</p>
                <p className="mt-1 font-serif text-2xl font-semibold text-foreground">
                  {countsQuery.isLoading ? "…" : (countsQuery.data?.meditations ?? 0)}
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary">
                <BookOpen className="h-5 w-5" />
              </span>
            </Link>

            <Link
              to="/sermoes"
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">Sermões</p>
                <p className="mt-1 font-serif text-2xl font-semibold text-foreground">
                  {countsQuery.isLoading ? "…" : (countsQuery.data?.sermons ?? 0)}
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                <Mic2 className="h-5 w-5" />
              </span>
            </Link>

            <Link
              to="/favoritos"
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">Favoritos</p>
                <p className="mt-1 font-serif text-2xl font-semibold text-foreground">
                  {countsQuery.isLoading ? "…" : (countsQuery.data?.favorites ?? 0)}
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-gold">
                <Star className="h-5 w-5" />
              </span>
            </Link>
          </section>

          <section aria-label="Resumo do ministério de ancião" className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Painel do Ministério
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <Link
                to="/agenda"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {upcomingEventsQuery.isLoading ? "…" : (upcomingEventsQuery.data ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Na agenda</p>
                </div>
              </Link>

              <Link
                to="/oracoes"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <HeartHandshake className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {ministryQuery.isLoading ? "…" : (ministryQuery.data?.prayingCount ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Em oração</p>
                </div>
              </Link>

              <Link
                to="/visitas"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Users className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {ministryQuery.isLoading ? "…" : (ministryQuery.data?.plannedVisitsCount ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Visitas</p>
                </div>
              </Link>

              <Link
                to="/estudos"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <BookMarked className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {ministryQuery.isLoading ? "…" : (ministryQuery.data?.activeStudiesCount ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Estudos ativos</p>
                </div>
              </Link>

              <Link
                to="/cultos"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <CalendarRange className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {ministryQuery.isLoading ? "…" : (ministryQuery.data?.servicePlansCount ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Cultos</p>
                </div>
              </Link>

              <Link
                to="/comissao"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Landmark className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold leading-none text-foreground">
                    {ministryQuery.isLoading ? "…" : (ministryQuery.data?.openBoardCount ?? 0)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">Pautas abertas</p>
                </div>
              </Link>
            </div>
          </section>

          {/* Weekly Overview ("Esta Semana") */}
          <section aria-labelledby="this-week-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="this-week-heading"
                  className="font-serif text-2xl font-semibold text-foreground"
                >
                  Esta Semana
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Próximos compromissos da Agenda e visitas com retorno para acompanhar.
                </p>
              </div>
              <Link
                to="/agenda"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Ver agenda completa
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {weeklyQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Skeleton className="h-52 rounded-2xl" />
                <Skeleton className="h-52 rounded-2xl" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Upcoming 3 Agenda Events */}
                <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                        <CalendarDays className="h-4 w-4 text-primary" />
                        Próximos na Agenda
                      </h3>
                      <Link
                        to="/agenda"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Abrir Agenda
                      </Link>
                    </div>

                    {(weeklyQuery.data?.upcomingEvents.length ?? 0) === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center">
                        <p className="text-xs text-muted-foreground">
                          Nenhum compromisso futuro cadastrado na Agenda ainda.
                        </p>
                        <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                          <Link to="/agenda">Adicionar ou importar PDF/Imagem</Link>
                        </Button>
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {weeklyQuery.data?.upcomingEvents.map((ev) => (
                          <li
                            key={ev.id}
                            className="rounded-xl border border-border/70 bg-background/60 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="secondary" className="rounded-full text-[10px]">
                                  {EVENT_TYPE_LABELS[ev.event_type as ChurchEventType] ??
                                    ev.event_type}
                                </Badge>
                                <span className="text-xs font-medium text-gold">
                                  {formatEventDateRange(ev.event_date, ev.end_date)}
                                </span>
                                {ev.event_time && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                                    <Clock className="h-3 w-3" />
                                    {ev.event_time}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1">
                                <Link
                                  to="/escrever"
                                  search={{ kind: "sermon", title: ev.title }}
                                  className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-secondary"
                                >
                                  Sermão
                                </Link>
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
                                  className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  Culto
                                </Link>
                              </div>
                            </div>

                            <p className="mt-1 font-serif text-base font-semibold text-foreground">
                              {ev.title}
                            </p>
                            {ev.preacher && (
                              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Mic2 className="h-3.5 w-3.5 text-primary" />
                                <span>Pregador:</span>
                                <strong className="text-sm font-bold text-foreground">
                                  {ev.preacher}
                                </strong>
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Pastoral Visits with Follow-ups / Planned */}
                <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Users className="h-4 w-4 text-primary" />
                        Visitas e Retornos
                      </h3>
                      <Link
                        to="/visitas"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Abrir Visitação
                      </Link>
                    </div>

                    {(weeklyQuery.data?.attentionVisits.length ?? 0) === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center">
                        <p className="text-xs text-muted-foreground">
                          Nenhuma visita planejada ou retorno pendente para os próximos dias.
                        </p>
                        <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
                          <Link to="/visitas">Agendar visita pastoral</Link>
                        </Button>
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {weeklyQuery.data?.attentionVisits.map((visit) => {
                          const due = isFollowUpDue(visit.follow_up_date);
                          const typeLabel =
                            VISIT_TYPE_LABELS[visit.visit_type as VisitType] ?? visit.visit_type;
                          return (
                            <li
                              key={visit.id}
                              className="flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge variant="secondary" className="rounded-full text-[10px]">
                                    {typeLabel}
                                  </Badge>
                                  {visit.follow_up_date && due ? (
                                    <Badge className="gap-1 rounded-full bg-amber-500/15 text-[10px] text-amber-800 hover:bg-amber-500/20 dark:text-amber-300">
                                      <CalendarClock className="h-3 w-3" />
                                      Retorno pendente
                                    </Badge>
                                  ) : visit.follow_up_date ? (
                                    <span className="text-[11px] font-medium text-gold">
                                      Retorno: {formatDateBr(visit.follow_up_date)}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-muted-foreground">
                                      Planejada: {formatDateBr(visit.visit_date)}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 truncate font-serif text-base font-semibold text-foreground">
                                  {visit.person_name}
                                </p>
                                {visit.notes && (
                                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                                    {visit.notes}
                                  </p>
                                )}
                              </div>
                              <Link
                                to="/visitas"
                                className="shrink-0 text-xs font-medium text-primary hover:underline"
                              >
                                Ver
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          <section aria-labelledby="recent-heading" className="space-y-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2
                  id="recent-heading"
                  className="font-serif text-2xl font-semibold text-foreground"
                >
                  Escritos recentes
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Continue de onde parou nas suas meditações e sermões privados.
                </p>
              </div>
              {recentDocs.length > 0 && (
                <Link
                  to="/meditacoes"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  Ver biblioteca
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            {recentQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <Skeleton key={item} className="h-52 rounded-2xl" />
                ))}
              </div>
            ) : recentDocs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <BookOpen className="mx-auto h-9 w-9 text-primary/60" />
                <h3 className="mt-3 font-serif text-xl font-semibold text-foreground">
                  Comece seu primeiro texto
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Sua conta privada está pronta. Escreva uma meditação pessoal da Bíblia ou
                  estruture um novo sermão no seu ritmo.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button asChild className="gap-2 rounded-xl">
                    <Link to="/escrever" search={{ kind: "meditation" }}>
                      <Feather className="h-4 w-4" />
                      Escrever meditação
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="gap-2 rounded-xl">
                    <Link to="/escrever" search={{ kind: "sermon" }}>
                      <Mic2 className="h-4 w-4" />
                      Preparar sermão
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {recentDocs.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    document={doc}
                    onToggleFavorite={(item) => favoriteMutation.mutate(item)}
                    onRequestDelete={(item) => setPendingDelete(item)}
                    favoritePending={favoriteMutation.isPending}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* Signed-out Public Preview + Pillars */
        <>
          <section
            aria-label="Como o Meu Refúgio funciona"
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <div className="rounded-2xl border border-border bg-card p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <BookOpen className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-serif text-lg font-semibold text-foreground">
                Meditações &amp; Sermões
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Um editor limpo e sem distrações para registrar reflexões diárias da Bíblia e
                organizar esboços de pregação por referência.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lavender text-lavender-foreground">
                <Sparkles className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-serif text-lg font-semibold text-foreground">
                Ajuda de IA opcional
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Peça contexto bíblico, perguntas de reflexão ou esboços quando quiser. Suas palavras
                nunca são alteradas sem a sua escolha.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-gold">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-serif text-lg font-semibold text-foreground">
                Espaço individual e privado
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Qualquer pessoa pode criar sua conta gratuita e manter suas anotações espirituais
                protegidas e acessíveis apenas para si.
              </p>
            </div>
          </section>

          <section aria-labelledby="examples-heading" className="space-y-5">
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-secondary/50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-xs">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h2 id="examples-heading" className="text-sm font-semibold text-foreground">
                    Exemplos públicos de como você pode organizar seus textos
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Estes textos são apenas exemplos ilustrativos e nunca são salvos
                    automaticamente. Entre para criar sua biblioteca pessoal.
                  </p>
                </div>
              </div>
              <Button asChild size="sm" className="shrink-0 rounded-xl">
                <Link to="/entrar">Entrar ou criar conta</Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {examples.map((doc) => (
                <DocumentCard key={doc.id} document={doc} />
              ))}
            </div>
          </section>
        </>
      )}

      {/* Ministry Quick Tools (Templates & Ceremonies) */}
      <section aria-labelledby="ministry-tools-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="ministry-tools-heading"
              className="font-serif text-xl font-semibold text-foreground"
            >
              Ferramentas para o ministério
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Modelos prontos para cada culto e checklists práticos de cerimônias especiais.
            </p>
          </div>
          <Link
            to="/cerimonias"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ClipboardCheck className="h-4 w-4" />
            Abrir Guia de Cerimônias
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MINISTRY_TEMPLATES.slice(0, 4).map((template) => (
            <Link
              key={template.id}
              to="/escrever"
              search={{ template: template.id }}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/35 hover:shadow-xs"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <FileText className="h-3.5 w-3.5" />
                  {template.occasion}
                </span>
                <p className="mt-1.5 font-serif text-base font-semibold text-foreground group-hover:text-primary">
                  {template.name}
                </p>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {template.description}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
                Usar modelo
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este texto?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; será removido permanentemente da sua conta. Esta
              ação não pode ser desfeita.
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
              {deleteMutation.isPending ? "Excluindo..." : "Excluir texto"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
