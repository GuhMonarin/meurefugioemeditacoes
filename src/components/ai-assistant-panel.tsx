import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Loader2, PlusCircle, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AI_QUICK_PROMPTS, type DocumentKind } from "@/lib/documents";
import { assistDocument } from "@/lib/documents.functions";

interface AiAssistantPanelProps {
  kind: DocumentKind;
  reference: string;
  content: string;
  isAuthenticated: boolean;
  onInsertSuggestion: (suggestion: string) => void;
}

export function AiAssistantPanel({
  kind,
  reference,
  content,
  isAuthenticated,
  onInsertSuggestion,
}: AiAssistantPanelProps) {
  const [request, setRequest] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const quickPrompts = AI_QUICK_PROMPTS[kind];

  async function handleGenerate(customRequest?: string) {
    const promptText = (customRequest ?? request).trim();
    const refText = reference.trim();

    if (!refText) {
      setErrorMessage("Informe uma referência bíblica no editor antes de pedir uma sugestão.");
      return;
    }
    if (!promptText) {
      setErrorMessage("Escolha uma sugestão rápida ou descreva como a IA pode ajudar.");
      return;
    }

    setErrorMessage("");
    setLoading(true);
    try {
      const result = await assistDocument({
        data: {
          kind,
          reference: refText,
          content: content.slice(0, 12000),
          request: promptText,
        },
      });
      if (result.error) {
        setErrorMessage(result.error);
      } else if (result.text) {
        setSuggestion(result.text);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Não foi possível obter a sugestão agora. Seu texto foi preservado.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!suggestion) return;
    try {
      await navigator.clipboard.writeText(suggestion);
      setCopied(true);
      toast.success("Sugestão copiada.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  }

  function handleInsert() {
    if (!suggestion) return;
    onInsertSuggestion(suggestion);
    toast.success("Sugestão adicionada ao final do seu texto.");
  }

  return (
    <aside
      aria-label="Ajuda de IA opcional"
      className="no-print rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lavender text-lavender-foreground">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Ajuda de IA</h2>
            <span className="rounded-full bg-lavender px-2 py-0.5 text-[11px] font-medium text-lavender-foreground">
              Opcional
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Peça ideias, contexto ou estrutura. Suas palavras nunca são substituídas automaticamente
            — você decide se quer inserir a sugestão.
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl bg-muted/60 p-4 text-center">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Entre na sua conta para receber sugestões de estudo e organização de esboços.
          </p>
          <Button asChild size="sm" variant="outline" className="mt-3 rounded-xl">
            <Link to="/entrar">Entrar para usar a IA</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Quick prompt chips */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Atalhos úteis</p>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setRequest(item.request);
                    void handleGenerate(item.request);
                  }}
                  className="cursor-pointer rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-lavender-foreground/30 hover:bg-lavender hover:text-lavender-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom request */}
          <div className="space-y-2">
            <label htmlFor="ai-request-input" className="text-xs font-medium text-muted-foreground">
              Ou escreva seu pedido
            </label>
            <Textarea
              id="ai-request-input"
              value={request}
              onChange={(event) => setRequest(event.target.value)}
              placeholder={
                kind === "sermon"
                  ? "Ex.: Ajude a organizar três pontos práticos sobre esperança a partir do meu rascunho..."
                  : "Ex.: Sugira perguntas para reflexão pessoal sobre esta passagem..."
              }
              rows={3}
              maxLength={1000}
              className="resize-none rounded-xl bg-background text-sm"
            />
            <Button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="w-full gap-2 rounded-xl bg-lavender-foreground text-white hover:bg-lavender-foreground/90 dark:text-[#1b1224]"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparando sugestão...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Pedir sugestão
                </>
              )}
            </Button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {suggestion && (
            <div className="space-y-3 rounded-xl border border-lavender-foreground/20 bg-lavender/45 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-lavender-foreground">
                  Sugestão gerada (não inserida ainda)
                </p>
                <button
                  type="button"
                  onClick={() => setSuggestion("")}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  title="Descartar sugestão"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Descartar
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-card/85 p-3 font-serif text-sm leading-relaxed text-foreground">
                {suggestion}
              </div>

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Confira sempre as referências e o contexto na sua Bíblia antes de usar.
              </p>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleInsert}
                  className="flex-1 gap-1.5 rounded-xl"
                >
                  <PlusCircle className="h-4 w-4" />
                  Inserir ao final do texto
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopy()}
                  className="gap-1.5 rounded-xl bg-card"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
