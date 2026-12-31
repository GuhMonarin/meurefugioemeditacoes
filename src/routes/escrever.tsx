import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileText,
  Loader2,
  Lock,
  Mic2,
  Presentation,
  Printer,
  Save,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AiAssistantPanel } from "@/components/ai-assistant-panel";
import { PulpitMode } from "@/components/pulpit-mode";
import { TemplatePickerDialog } from "@/components/template-picker-dialog";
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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import {
  appendSuggestion,
  countWords,
  documentInput,
  downloadPulpitText,
  estimateReadingMinutes,
  getExampleById,
  getMinistryTemplateById,
  kindLabel,
  MINISTRY_TEMPLATES,
  type DocumentKind,
  type MinistryTemplate,
} from "@/lib/documents";
import { deleteDocument, getDocument, saveDocument } from "@/lib/documents.functions";
import { cn } from "@/lib/utils";

const editorSearchSchema = z.object({
  kind: z.enum(["meditation", "sermon"]).optional(),
  id: z.string().uuid().optional(),
  example: z.string().optional(),
  template: z.string().optional(),
  title: z.string().max(200).optional(),
});

export const Route = createFileRoute("/escrever")({
  validateSearch: (search) => editorSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Escrever — Meu Refúgio" },
      {
        name: "description",
        content:
          "Escreva meditações pessoais e prepare sermões em um editor calmo com Modo Púlpito, modelos prontos e ajuda de IA opcional.",
      },
    ],
  }),
  component: EditorPage,
});

function EditorPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const { isDark } = useTheme();

  const exampleDoc = search.example ? getExampleById(search.example) : undefined;
  const isExampleView = Boolean(exampleDoc);

  const [docId, setDocId] = useState<string | undefined>(search.id);
  const [kind, setKind] = useState<DocumentKind>(search.kind ?? "meditation");
  const [title, setTitle] = useState("");
  const [reference, setReference] = useState("");
  const [content, setContent] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [pulpitOpen, setPulpitOpen] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [validationError, setValidationError] = useState("");

  const existingQuery = useQuery({
    queryKey: ["document", search.id],
    enabled: Boolean(user && search.id && !isExampleView),
    queryFn: () => getDocument({ data: { id: search.id! } }),
  });

  // Sync form state when switching route search params (new vs template vs existing)
  useEffect(() => {
    if (isExampleView) return;
    if (!search.id) {
      const presetTemplate = search.template ? getMinistryTemplateById(search.template) : undefined;
      setDocId(undefined);
      if (presetTemplate) {
        setKind(presetTemplate.kind);
        setTitle(search.title ?? "");
        setReference("");
        setContent(presetTemplate.content);
        setFavorite(false);
        setHasUnsavedChanges(false);
        setValidationError("");
      } else {
        setKind(search.kind ?? "meditation");
        setTitle(search.title ?? "");
        setReference("");
        setContent("");
        setFavorite(false);
        setHasUnsavedChanges(false);
        setValidationError("");
      }
    }
  }, [search.id, search.kind, search.template, search.title, isExampleView]);

  // Populate editor when existing document finishes loading
  useEffect(() => {
    const doc = existingQuery.data;
    if (!doc || isExampleView) return;
    setDocId(doc.id);
    setKind(doc.kind === "sermon" ? "sermon" : "meditation");
    setTitle(doc.title);
    setReference(doc.reference);
    setContent(doc.content);
    setFavorite(doc.favorite);
    setHasUnsavedChanges(false);
    setValidationError("");
  }, [existingQuery.data, isExampleView]);

  const saveMutation = useMutation({
    mutationFn: (payload: z.infer<typeof documentInput>) => saveDocument({ data: payload }),
    onSuccess: (saved) => {
      setDocId(saved.id);
      setHasUnsavedChanges(false);
      setValidationError("");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["document-counts"] });
      queryClient.setQueryData(["document", saved.id], saved);
      toast.success("Texto salvo com segurança.");
      if (search.id !== saved.id) {
        void navigate({
          to: "/escrever",
          search: { id: saved.id },
          replace: true,
        });
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar. Seu texto continua no editor.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDocument({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["document-counts"] });
      toast.success("Texto excluído.");
      void navigate({ to: kind === "sermon" ? "/sermoes" : "/meditacoes" });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir este texto.");
    },
  });

  const handleSave = useCallback(() => {
    if (isExampleView) return;
    if (!user) {
      toast.info("Entre na sua conta para salvar este texto.");
      return;
    }

    const parsed = documentInput.safeParse({
      ...(docId ? { id: docId } : {}),
      kind,
      title,
      reference,
      content,
      favorite,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Verifique os campos antes de salvar.";
      setValidationError(firstIssue);
      toast.error(firstIssue);
      return;
    }

    setValidationError("");
    saveMutation.mutate(parsed.data);
  }, [content, docId, favorite, isExampleView, kind, reference, saveMutation, title, user]);

  // Keyboard shortcut Ctrl/Cmd + S
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        handleSave();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave]);

  function handleInsertSuggestion(suggestion: string) {
    setContent((prev) => appendSuggestion(prev, suggestion));
    setHasUnsavedChanges(true);
  }

  function handleApplyMinistryTemplate(template: MinistryTemplate, mode: "replace" | "append") {
    setKind(template.kind);
    if (!reference.trim() && mode === "replace") {
      setReference(template.suggestedReference);
    }
    setContent((prev) =>
      mode === "append" ? appendSuggestion(prev, template.content) : template.content,
    );
    setHasUnsavedChanges(true);
    toast.success(`Modelo "${template.name}" aplicado.`);
  }

  function handleExportTxt(docParams: {
    kind: DocumentKind;
    title: string;
    reference: string;
    content: string;
  }) {
    downloadPulpitText(docParams);
    toast.success("Texto exportado para arquivo (.txt).");
  }

  // Example Read-Only View (never saved on load)
  if (exampleDoc) {
    const exampleKind: DocumentKind = exampleDoc.kind === "sermon" ? "sermon" : "meditation";
    const exampleIsSermon = exampleKind === "sermon";
    return (
      <div className="page-container max-w-4xl">
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              Voltar ao início
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPulpitOpen(true)}
              className="gap-1.5 rounded-xl"
            >
              <Presentation className="h-4 w-4" />
              Modo Púlpito
            </Button>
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
            <Button asChild size="sm" className="gap-1.5 rounded-xl">
              <Link to="/escrever" search={{ kind: exampleKind }}>
                Escrever meu próprio texto
              </Link>
            </Button>
          </div>
        </div>

        <div className="no-print mb-6 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm text-foreground">
            <Badge variant="outline" className="rounded-full bg-card">
              Exemplo público
            </Badge>
            <span className="text-muted-foreground">
              Texto ilustrativo somente leitura — não é salvo na sua conta.
            </span>
          </div>
          {!user && (
            <Button asChild size="sm" variant="outline" className="shrink-0 rounded-xl bg-card">
              <Link to="/entrar">Entrar para salvar seus textos</Link>
            </Button>
          )}
        </div>

        <article className="pulpit-print-sheet rounded-3xl border border-border bg-card p-7 shadow-xs sm:p-11">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1 rounded-full">
              {exampleIsSermon ? <Mic2 className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
              {kindLabel(exampleKind)}
            </Badge>
            {exampleDoc.reference && (
              <span className="text-sm font-medium text-gold">{exampleDoc.reference}</span>
            )}
          </div>

          <h1 className="mt-4 font-serif text-3xl leading-snug font-semibold text-foreground sm:text-4xl">
            {exampleDoc.title}
          </h1>

          <div className="pulpit-print-body mt-7 whitespace-pre-wrap font-serif text-base leading-8 text-foreground/90">
            {exampleDoc.content}
          </div>
        </article>

        <PulpitMode
          open={pulpitOpen}
          onClose={() => setPulpitOpen(false)}
          kind={exampleKind}
          title={exampleDoc.title}
          reference={exampleDoc.reference}
          content={exampleDoc.content}
          defaultDark={isDark}
        />
      </div>
    );
  }

  // Loading existing document
  if (search.id && (authLoading || existingQuery.isLoading)) {
    return (
      <div className="page-container space-y-5">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-[520px] rounded-3xl" />
      </div>
    );
  }

  // Signed out trying to open a private document id
  if (search.id && !user) {
    return (
      <div className="page-container max-w-xl py-16 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-foreground">
          Este texto é privado
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Entre na sua conta para abrir e editar os textos da sua biblioteca pessoal.
        </p>
        <Button asChild className="mt-6 rounded-xl">
          <Link to="/entrar">Entrar na conta</Link>
        </Button>
      </div>
    );
  }

  // Document ID not found or belongs to another user
  if (search.id && existingQuery.isSuccess && !existingQuery.data) {
    return (
      <div className="page-container max-w-xl py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold text-foreground">Texto não encontrado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Este texto pode ter sido excluído ou pertence a outra conta.
        </p>
        <Button asChild variant="outline" className="mt-6 rounded-xl">
          <Link to="/">Voltar ao início</Link>
        </Button>
      </div>
    );
  }

  const words = countWords(content);
  const readingMinutes = estimateReadingMinutes(content);

  return (
    <div className="page-container">
      {/* Top Toolbar */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <Link to={kind === "sermon" ? "/sermoes" : "/meditacoes"}>
              <ArrowLeft className="h-4 w-4" />
              {kind === "sermon" ? "Sermões" : "Meditações"}
            </Link>
          </Button>
          {hasUnsavedChanges && (
            <span className="text-xs text-muted-foreground">• Alterações não salvas</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setFavorite((prev) => !prev);
              setHasUnsavedChanges(true);
            }}
            className={cn("gap-1.5 rounded-xl", favorite && "text-gold")}
            aria-pressed={favorite}
          >
            <Star className="h-4 w-4" fill={favorite ? "currentColor" : "none"} />
            <span className="hidden sm:inline">{favorite ? "Favorito" : "Favoritar"}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTemplateDialogOpen(true)}
            className="gap-1.5 rounded-xl"
            title="Escolher modelo pronto para Culto de Sábado, Quarta, Pôr do Sol ou Pequeno Grupo"
          >
            <FileText className="h-4 w-4" />
            <span>Modelos</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPulpitOpen(true)}
            className="gap-1.5 rounded-xl"
            title="Abrir leitura em tela cheia com cronômetro e ajuste de fonte"
          >
            <Presentation className="h-4 w-4" />
            <span>Modo Púlpito</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAiPanel((prev) => !prev)}
            className={cn(
              "gap-1.5 rounded-xl",
              showAiPanel && "border-lavender-foreground/30 bg-lavender text-lavender-foreground",
            )}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">{showAiPanel ? "Ocultar IA" : "Ajuda de IA"}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExportTxt({ kind, title, reference, content })}
            className="gap-1.5 rounded-xl"
            title="Exportar esboço em arquivo .txt"
          >
            <Download className="h-4 w-4" />
            <span className="hidden xl:inline">.txt</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5 rounded-xl"
            title="Imprimir formatado para púlpito ou salvar PDF"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden xl:inline">Imprimir</span>
          </Button>

          {docId && user && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
              className="gap-1.5 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              title="Excluir texto"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            disabled={saveMutation.isPending || !user}
            onClick={handleSave}
            className="gap-1.5 rounded-xl"
          >
            {saveMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Salvar
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Sign-in reminder when visitor opens editor */}
      {!authLoading && !user && (
        <div className="no-print mb-6 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/55 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sm">
            <Lock className="h-4 w-4 shrink-0 text-primary" />
            <p className="text-muted-foreground">
              Você pode experimentar o editor, os modelos prontos e o Modo Púlpito livremente, mas
              precisa entrar na sua conta para salvar este texto na sua biblioteca privada.
            </p>
          </div>
          <Button asChild size="sm" className="shrink-0 rounded-xl">
            <Link to="/entrar">Entrar para salvar</Link>
          </Button>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="no-print mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {validationError}
        </div>
      )}

      {/* Main Editor + Optional AI Assistant Layout */}
      <div
        className={cn(
          "grid grid-cols-1 items-start gap-6",
          showAiPanel && "lg:grid-cols-[minmax(0,1fr)_340px]",
        )}
      >
        {/* Paper Writing Canvas */}
        <div className="pulpit-print-sheet rounded-3xl border border-border bg-card p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-9">
          {/* Kind Switcher & Reference */}
          <div className="no-print flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="radiogroup"
              aria-label="Tipo do texto"
              className="inline-flex self-start rounded-xl bg-muted p-1"
            >
              <button
                type="button"
                role="radio"
                aria-checked={kind === "meditation"}
                onClick={() => {
                  setKind("meditation");
                  setHasUnsavedChanges(true);
                }}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors",
                  kind === "meditation"
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Meditação
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={kind === "sermon"}
                onClick={() => {
                  setKind("sermon");
                  setHasUnsavedChanges(true);
                }}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors",
                  kind === "sermon"
                    ? "bg-card text-amber-900 shadow-xs dark:text-amber-200"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Mic2 className="h-3.5 w-3.5" />
                Sermão
              </button>
            </div>

            <div className="w-full sm:max-w-xs">
              <label htmlFor="doc-reference" className="sr-only">
                Referência bíblica
              </label>
              <Input
                id="doc-reference"
                value={reference}
                onChange={(event) => {
                  setReference(event.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="Referência bíblica (ex.: Salmos 23:1–6)"
                maxLength={200}
                className="h-9 rounded-xl bg-background text-sm"
              />
            </div>
          </div>

          {/* Print-only pulpit header */}
          <div className="hidden print:mb-5 print:block print:border-b print:border-black/20 print:pb-3">
            <p className="text-xs font-semibold tracking-widest text-neutral-600 uppercase">
              Meu Refúgio • {kindLabel(kind)} {reference ? `• ${reference}` : ""}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold text-black">
              {title || "Sem título"}
            </h1>
          </div>

          {/* Title */}
          <div className="no-print mt-6">
            <label htmlFor="doc-title" className="sr-only">
              Título
            </label>
            <input
              id="doc-title"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setHasUnsavedChanges(true);
              }}
              placeholder={kind === "sermon" ? "Título do sermão..." : "Título da sua meditação..."}
              maxLength={200}
              className="w-full border-0 bg-transparent font-serif text-2xl font-semibold tracking-tight text-foreground placeholder:text-muted-foreground/55 focus:outline-hidden sm:text-3xl"
            />
          </div>

          {/* Quick ministry template chips when content is empty */}
          {!content.trim() && (
            <div className="no-print mt-4 space-y-2">
              <p className="text-xs text-muted-foreground">Começar com um modelo pronto:</p>
              <div className="flex flex-wrap items-center gap-2">
                {MINISTRY_TEMPLATES.slice(0, 5).map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => handleApplyMinistryTemplate(template, "replace")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-primary"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {template.occasion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Body Content (screen textarea) */}
          <div className="no-print mt-5">
            <label htmlFor="doc-content" className="sr-only">
              Conteúdo do texto
            </label>
            <Textarea
              id="doc-content"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setHasUnsavedChanges(true);
              }}
              placeholder={
                kind === "sermon"
                  ? "Escreva aqui a introdução, os pontos principais, aplicações e conclusão do seu sermão..."
                  : "Escreva livremente o que a Palavra falou ao seu coração hoje, suas reflexões e sua oração..."
              }
              maxLength={60000}
              rows={18}
              className="min-h-[400px] resize-y border-0 bg-transparent p-0 font-serif text-base leading-8 text-foreground shadow-none placeholder:text-muted-foreground/55 focus-visible:ring-0"
            />
          </div>

          {/* Print-only body (cleanly formatted without textarea clipping) */}
          <div className="pulpit-print-body hidden whitespace-pre-wrap font-serif print:block">
            {content}
          </div>

          {/* Footer Status */}
          <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
            <span>
              {words} {words === 1 ? "palavra" : "palavras"}
              {readingMinutes > 0 && ` • ~${readingMinutes} min de fala`}
            </span>
            <span>Atalho: Ctrl + S para salvar</span>
          </div>
        </div>

        {/* Optional AI Assistant Panel */}
        {showAiPanel && (
          <AiAssistantPanel
            kind={kind}
            reference={reference}
            content={content}
            isAuthenticated={Boolean(user)}
            onInsertSuggestion={handleInsertSuggestion}
          />
        )}
      </div>

      {/* Fullscreen Pulpit Mode */}
      <PulpitMode
        open={pulpitOpen}
        onClose={() => setPulpitOpen(false)}
        kind={kind}
        title={title}
        reference={reference}
        content={content}
        defaultDark={isDark}
      />

      {/* Ministry Templates Picker Dialog */}
      <TemplatePickerDialog
        open={templateDialogOpen}
        onOpenChange={setTemplateDialogOpen}
        hasExistingContent={Boolean(content.trim())}
        onSelectTemplate={handleApplyMinistryTemplate}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este texto?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{title || "Sem título"}&rdquo; será removido permanentemente da sua conta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (docId) deleteMutation.mutate(docId);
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
