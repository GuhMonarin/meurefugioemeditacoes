import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Check, ClipboardCheck, Feather, Info, Printer, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CEREMONY_GUIDES, type CeremonyGuide } from "@/lib/ceremonies";
import { cn } from "@/lib/utils";

const CHECKLIST_STORAGE_KEY = "meu-refugio-ceremony-checks";

export const Route = createFileRoute("/cerimonias")({
  head: () => ({
    meta: [
      { title: "Guia de Cerimônias — Meu Refúgio" },
      {
        name: "description",
        content:
          "Roteiros práticos, referências bíblicas e checklists de preparação para Santa Ceia, Unção, Dedicação de Crianças, Batismo, Pôr do Sol e Culto de Consolo.",
      },
    ],
  }),
  component: CeremoniesPage,
});

function loadCheckedMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

function CeremoniesPage() {
  const [selectedId, setSelectedId] = useState<string>(CEREMONY_GUIDES[0]?.id ?? "santa-ceia");
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCheckedMap(loadCheckedMap());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedMap));
    } catch {
      // Ignore blocked storage
    }
  }, [checkedMap, hydrated]);

  const activeGuide: CeremonyGuide =
    CEREMONY_GUIDES.find((guide) => guide.id === selectedId) ?? CEREMONY_GUIDES[0]!;

  function toggleItem(itemId: string) {
    setCheckedMap((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }

  function resetChecklist(guide: CeremonyGuide) {
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const item of guide.checklist) {
        delete next[item.id];
      }
      return next;
    });
    toast.success("Checklist reiniciado para a próxima cerimônia.");
  }

  const completedCount = activeGuide.checklist.filter((item) =>
    Boolean(checkedMap[item.id]),
  ).length;
  const totalCount = activeGuide.checklist.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const phases = ["Preparação", "Durante a cerimônia", "Acompanhamento"] as const;

  const editorSearch = activeGuide.recommendedTemplateId
    ? { template: activeGuide.recommendedTemplateId }
    : { kind: activeGuide.recommendedKind };

  return (
    <div className="page-container space-y-8">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Apoio ao Ancião
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Guia de Cerimônias Especiais
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Roteiros práticos, referências bíblicas e checklists salvos neste dispositivo para
            organizar cada momento especial com reverência e tranquilidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5 rounded-xl"
          >
            <Printer className="h-4 w-4" />
            Imprimir guia
          </Button>
          <Button asChild size="sm" className="gap-1.5 rounded-xl">
            <Link to="/escrever" search={editorSearch}>
              <Feather className="h-4 w-4" />
              Preparar mensagem
            </Link>
          </Button>
        </div>
      </div>

      {/* Layout: Selector + Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Ceremony List */}
        <nav aria-label="Lista de cerimônias" className="no-print space-y-2.5">
          {CEREMONY_GUIDES.map((guide) => {
            const isActive = guide.id === activeGuide.id;
            const done = guide.checklist.filter((item) => Boolean(checkedMap[item.id])).length;
            const total = guide.checklist.length;
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => setSelectedId(guide.id)}
                className={cn(
                  "w-full cursor-pointer rounded-2xl border p-4 text-left transition-all",
                  isActive
                    ? "border-primary/45 bg-secondary/70 shadow-2xs"
                    : "border-border bg-card hover:border-primary/25 hover:bg-muted/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-primary">{guide.category}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {done}/{total}
                  </span>
                </div>
                <p className="mt-1 font-serif text-base font-semibold text-foreground">
                  {guide.title}
                </p>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {guide.subtitle}
                </p>
              </button>
            );
          })}
        </nav>

        {/* Active Ceremony Guide & Interactive Checklist */}
        <article className="pulpit-print-sheet space-y-6 rounded-3xl border border-border bg-card p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-8">
          <header className="border-b border-border/80 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="secondary" className="rounded-full">
                {activeGuide.category}
              </Badge>
              <span className="no-print text-xs font-medium text-muted-foreground tabular-nums">
                Checklist: {completedCount} de {totalCount} ({progressPct}%)
              </span>
            </div>

            <h2 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {activeGuide.title}
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{activeGuide.subtitle}</p>

            {/* Biblical References */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gold">
                <BookOpen className="h-3.5 w-3.5" />
                Referências bíblicas:
              </span>
              {activeGuide.biblicalReferences.map((ref) => (
                <Badge
                  key={ref}
                  variant="outline"
                  className="rounded-full border-border bg-background font-normal text-foreground"
                >
                  {ref}
                </Badge>
              ))}
            </div>
          </header>

          {/* Pastoral Note */}
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/45 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed text-foreground/90">
              {activeGuide.pastoralNotes}
            </p>
          </div>

          {/* Order of Service */}
          <section aria-labelledby="order-heading" className="space-y-3">
            <h3 id="order-heading" className="font-serif text-lg font-semibold text-foreground">
              Ordem sugerida da cerimônia
            </h3>
            <ol className="space-y-2.5">
              {activeGuide.orderOfService.map((step) => (
                <li
                  key={step}
                  className="rounded-xl border border-border/70 bg-background/60 px-4 py-3 text-sm leading-relaxed text-foreground"
                >
                  {step}
                </li>
              ))}
            </ol>
          </section>

          {/* Interactive Checklist */}
          <section aria-labelledby="checklist-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="checklist-heading"
                className="font-serif text-lg font-semibold text-foreground"
              >
                Checklist prático
              </h3>
              {completedCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => resetChecklist(activeGuide)}
                  className="no-print gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar checklist
                </Button>
              )}
            </div>

            {/* Progress Bar */}
            <div className="no-print h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="space-y-5">
              {phases.map((phase) => {
                const items = activeGuide.checklist.filter((item) => item.phase === phase);
                if (items.length === 0) return null;
                return (
                  <div key={phase} className="space-y-2">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {phase}
                    </p>
                    <ul className="space-y-2">
                      {items.map((item) => {
                        const checked = Boolean(checkedMap[item.id]);
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => toggleItem(item.id)}
                              className={cn(
                                "flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors",
                                checked
                                  ? "border-primary/30 bg-secondary/45 text-muted-foreground"
                                  : "border-border bg-background/70 text-foreground hover:border-primary/35",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                  checked
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-input bg-card",
                                )}
                              >
                                {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                              </span>
                              <span className={cn("leading-relaxed", checked && "line-through")}>
                                {item.label}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
