import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Download,
  Eye,
  EyeOff,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { RichTextView } from "@/components/rich-text-view";
import { Button } from "@/components/ui/button";
import {
  countWords,
  downloadPulpitText,
  estimateReadingMinutes,
  formatDurationSeconds,
  kindLabel,
  type DocumentKind,
} from "@/lib/documents";
import { cn } from "@/lib/utils";

type PulpitSurface = "paper" | "sepia" | "night";

const FONT_STEPS = [18, 20, 23, 27, 31] as const;
const TIMER_PRESETS = [
  { label: "Livre", minutes: 0 },
  { label: "15 min", minutes: 15 },
  { label: "25 min", minutes: 25 },
  { label: "30 min", minutes: 30 },
  { label: "35 min", minutes: 35 },
  { label: "45 min", minutes: 45 },
] as const;

const PREFS_STORAGE_KEY = "meu-refugio-pulpit-prefs";

interface PulpitModeProps {
  open: boolean;
  onClose: () => void;
  kind: DocumentKind;
  title: string;
  reference: string;
  content: string;
  defaultDark?: boolean | undefined;
}

interface StoredPulpitPrefs {
  fontIndex: number;
  surface: PulpitSurface;
  targetMinutes: number;
}

function readPrefs(defaultDark: boolean): StoredPulpitPrefs {
  const fallback: StoredPulpitPrefs = {
    fontIndex: 2,
    surface: defaultDark ? "night" : "paper",
    targetMinutes: 30,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredPulpitPrefs>;
    const fontIndex =
      typeof parsed.fontIndex === "number" &&
      parsed.fontIndex >= 0 &&
      parsed.fontIndex < FONT_STEPS.length
        ? parsed.fontIndex
        : fallback.fontIndex;
    const surface: PulpitSurface =
      parsed.surface === "paper" || parsed.surface === "sepia" || parsed.surface === "night"
        ? parsed.surface
        : fallback.surface;
    const targetMinutes =
      typeof parsed.targetMinutes === "number" && parsed.targetMinutes >= 0
        ? parsed.targetMinutes
        : fallback.targetMinutes;
    return { fontIndex, surface, targetMinutes };
  } catch {
    return fallback;
  }
}

export function PulpitMode({
  open,
  onClose,
  kind,
  title,
  reference,
  content,
  defaultDark = false,
}: PulpitModeProps) {
  const [fontIndex, setFontIndex] = useState(2);
  const [surface, setSurface] = useState<PulpitSurface>(defaultDark ? "night" : "paper");
  const [targetMinutes, setTargetMinutes] = useState(30);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [showTimer, setShowTimer] = useState(true);

  useEffect(() => {
    if (!open) return;
    const prefs = readPrefs(defaultDark);
    setFontIndex(prefs.fontIndex);
    setSurface(prefs.surface);
    setTargetMinutes(prefs.targetMinutes);
  }, [open, defaultDark]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ fontIndex, surface, targetMinutes }),
      );
    } catch {
      // Ignore blocked storage
    }
  }, [open, fontIndex, surface, targetMinutes]);

  // Timer tick
  useEffect(() => {
    if (!open || !running) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, running]);

  // Lock body scroll & request screen Wake Lock while open
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((lock) => {
          sentinel = lock;
        })
        .catch(() => {
          // Wake lock not permitted or unsupported
        });
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [open]);

  // Keyboard shortcuts while Pulpit Mode is open
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      const target = event.target as HTMLElement | null;
      const isInteractive =
        target?.tagName === "BUTTON" || target?.tagName === "SELECT" || target?.tagName === "INPUT";
      if (event.code === "Space" && !isInteractive) {
        event.preventDefault();
        setRunning((prev) => !prev);
      } else if (event.key === "+" || event.key === "=") {
        setFontIndex((prev) => Math.min(FONT_STEPS.length - 1, prev + 1));
      } else if (event.key === "-") {
        setFontIndex((prev) => Math.max(0, prev - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const words = useMemo(() => countWords(content), [content]);
  const estMinutes = useMemo(() => estimateReadingMinutes(content), [content]);

  if (!open) return null;

  const fontSize = FONT_STEPS[fontIndex] ?? 23;
  const targetSeconds = targetMinutes * 60;
  const remainingSeconds = targetSeconds - elapsedSeconds;
  const progressPct =
    targetSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100)) : 0;

  const isWarning = targetSeconds > 0 && remainingSeconds <= 300 && remainingSeconds > 0;
  const isOvertime = targetSeconds > 0 && remainingSeconds <= 0;

  const surfaceClasses: Record<PulpitSurface, string> = {
    paper: "bg-[#fcfbf7] text-[#1f261f]",
    sepia: "bg-[#f5ebd8] text-[#2e2418]",
    night: "bg-[#121713] text-[#eef0e8]",
  };

  const barClasses: Record<PulpitSurface, string> = {
    paper: "border-[#e6e0d4] bg-[#f7f4ec]/95 text-[#1f261f]",
    sepia: "border-[#dfd1b8] bg-[#efe2ca]/95 text-[#2e2418]",
    night: "border-white/10 bg-[#182019]/95 text-[#eef0e8]",
  };

  const headingClasses: Record<PulpitSurface, string> = {
    paper: "text-[#355434] border-[#355434]/35",
    sepia: "text-[#6c471b] border-[#6c471b]/35",
    night: "text-[#9fd09a] border-[#9fd09a]/35",
  };

  const quoteClasses: Record<PulpitSurface, string> = {
    paper: "border-[#b28a49] bg-[#f4efe4] text-[#283128]",
    sepia: "border-[#8d6127] bg-[#ecddc2] text-[#3a2d1e]",
    night: "border-[#c7a76c] bg-[#1b241d] text-[#e5e8df]",
  };

  const markClasses: Record<PulpitSurface, string> = {
    paper: "rounded px-1 py-0.5 bg-[#f7e28b]/85 text-[#1f261f]",
    sepia: "rounded px-1 py-0.5 bg-[#ebc96d]/75 text-[#2e2418]",
    night: "rounded px-1 py-0.5 bg-[#6a5a24]/70 text-[#fff8dc]",
  };

  const mutedTextClass: Record<PulpitSurface, string> = {
    paper: "text-[#5f665a]",
    sepia: "text-[#6c5b46]",
    night: "text-[#a4aea1]",
  };

  function handleExportTxt() {
    downloadPulpitText({ kind, title, reference, content });
    toast.success("Esboço exportado em texto (.txt).");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Púlpito"
      className={cn(
        "fixed inset-0 z-50 flex flex-col overflow-hidden transition-colors",
        surfaceClasses[surface],
      )}
    >
      {/* Top Pulpit Control Bar */}
      <header
        className={cn(
          "no-print flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur-xs sm:px-6",
          barClasses[surface],
        )}
      >
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="gap-1.5 text-current hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
            Sair do Púlpito
          </Button>
          <span className={cn("hidden text-xs sm:inline", mutedTextClass[surface])}>
            • {words} palavras (~{estMinutes} min de fala)
          </span>
        </div>

        {/* Font size & Surface controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-current/15 p-0.5">
            <button
              type="button"
              onClick={() => setFontIndex((prev) => Math.max(0, prev - 1))}
              disabled={fontIndex <= 0}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10 disabled:opacity-35"
              aria-label="Diminuir fonte"
              title="Diminuir fonte (-)"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-xs font-medium tabular-nums">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontIndex((prev) => Math.min(FONT_STEPS.length - 1, prev + 1))}
              disabled={fontIndex >= FONT_STEPS.length - 1}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10 disabled:opacity-35"
              aria-label="Aumentar fonte"
              title="Aumentar fonte (+)"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label="Aparência do púlpito"
            className="flex items-center rounded-xl border border-current/15 p-0.5 text-xs"
          >
            {(
              [
                { id: "paper", label: "Papel" },
                { id: "sepia", label: "Sépia" },
                { id: "night", label: "Noite" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={surface === option.id}
                onClick={() => setSurface(option.id)}
                className={cn(
                  "cursor-pointer rounded-lg px-2.5 py-1 font-medium transition-colors",
                  surface === option.id
                    ? "bg-primary text-primary-foreground"
                    : "opacity-75 hover:opacity-100",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowTimer((prev) => !prev)}
            className="gap-1.5 text-current hover:bg-black/10"
            title={showTimer ? "Ocultar cronômetro" : "Mostrar cronômetro"}
          >
            {showTimer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span className="hidden md:inline">
              {showTimer ? "Ocultar tempo" : "Mostrar tempo"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleExportTxt}
            className="gap-1.5 text-current hover:bg-black/10"
            title="Baixar arquivo de texto"
          >
            <Download className="h-4 w-4" />
            <span className="hidden lg:inline">.txt</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5 text-current hover:bg-black/10"
            title="Imprimir ou salvar em PDF"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden lg:inline">Imprimir</span>
          </Button>
        </div>
      </header>

      {/* Discreet Pulpit Timer Strip */}
      {showTimer && (
        <div className={cn("no-print border-b px-4 py-2.5 sm:px-6", barClasses[surface])}>
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 opacity-70" />
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span
                  className={cn(
                    "font-mono text-xl font-semibold tracking-tight",
                    isOvertime ? "text-red-500" : isWarning ? "text-amber-500" : "text-current",
                  )}
                >
                  {formatDurationSeconds(elapsedSeconds)}
                </span>
                {targetSeconds > 0 && (
                  <span
                    className={cn(
                      "text-xs font-medium",
                      isOvertime
                        ? "text-red-500"
                        : isWarning
                          ? "text-amber-500"
                          : mutedTextClass[surface],
                    )}
                  >
                    {isOvertime
                      ? `Tempo excedido em ${formatDurationSeconds(Math.abs(remainingSeconds))}`
                      : `Restam ${formatDurationSeconds(remainingSeconds)}`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTargetMinutes(preset.minutes)}
                    className={cn(
                      "cursor-pointer rounded-lg px-2 py-1 text-xs font-medium transition-colors",
                      targetMinutes === preset.minutes
                        ? "bg-primary text-primary-foreground"
                        : "opacity-70 hover:bg-black/10 hover:opacity-100",
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 pl-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setRunning((prev) => !prev)}
                  className="h-8 gap-1.5 rounded-lg px-3"
                >
                  {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {running ? "Pausar" : elapsedSeconds > 0 ? "Retomar" : "Iniciar"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRunning(false);
                    setElapsedSeconds(0);
                  }}
                  className="h-8 w-8 rounded-lg border-current/20 bg-transparent p-0 text-current hover:bg-black/10"
                  aria-label="Zerar cronômetro"
                  title="Zerar cronômetro"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {targetSeconds > 0 && (
            <div className="mx-auto mt-2 h-1.5 max-w-4xl overflow-hidden rounded-full bg-current/10">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  isOvertime ? "bg-red-500" : isWarning ? "bg-amber-500" : "bg-primary",
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Main Pulpit Reading Canvas */}
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12">
        <article className="pulpit-print-sheet mx-auto max-w-3xl pb-24">
          <header className="border-b border-current/15 pb-6">
            <p
              className={cn(
                "text-xs font-semibold tracking-widest uppercase",
                mutedTextClass[surface],
              )}
            >
              {kindLabel(kind)} {reference.trim() ? `• ${reference.trim()}` : ""}
            </p>
            <h1
              className="mt-3 font-serif leading-tight font-semibold tracking-tight"
              style={{ fontSize: `${Math.round(fontSize * 1.45)}px` }}
            >
              {title.trim() || "Sem título"}
            </h1>
          </header>

          <div className="pulpit-print-body mt-8">
            {!content.trim() ? (
              <p
                className={cn("font-serif italic", mutedTextClass[surface])}
                style={{ fontSize: `${fontSize}px`, lineHeight: 1.7 }}
              >
                Escreva seu esboço ou meditação no editor para visualizar aqui no Modo Púlpito.
              </p>
            ) : (
              <RichTextView
                content={content}
                inferPlainHeadings
                baseFontSize={fontSize}
                headingClassName={headingClasses[surface]}
                quoteClassName={quoteClasses[surface]}
                markClassName={markClasses[surface]}
              />
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
