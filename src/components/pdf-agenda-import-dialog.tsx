import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import {
  churchEventInput,
  EVENT_TYPE_LABELS,
  EVENT_TYPE_VALUES,
  parseScheduleTextToEvents,
  type ChurchEventType,
  type ImportedEventDraft,
} from "@/lib/agenda";
import {
  importChurchEvents,
  organizeAgendaImageWithAi,
  organizeAgendaPdfWithAi,
} from "@/lib/agenda.functions";
import { extractTextFromPdfFile, prepareScheduleImageDataUrl } from "@/lib/pdf-extract";
import { cn } from "@/lib/utils";

interface PdfAgendaImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultYear: number;
}

export function PdfAgendaImportDialog({
  open,
  onOpenChange,
  defaultYear,
}: PdfAgendaImportDialogProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [targetYear, setTargetYear] = useState(defaultYear);
  const [sourceKind, setSourceKind] = useState<"none" | "pdf" | "image">("none");
  const [fileName, setFileName] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [rawText, setRawText] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [showRawText, setShowRawText] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [aiOrganizing, setAiOrganizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [drafts, setDrafts] = useState<ImportedEventDraft[]>([]);

  const importMutation = useMutation({
    mutationFn: (events: Parameters<typeof importChurchEvents>[0]["data"]["events"]) =>
      importChurchEvents({ data: { events } }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["church-events"] });
      queryClient.invalidateQueries({ queryKey: ["upcoming-events-count"] });
      queryClient.invalidateQueries({ queryKey: ["weekly-overview"] });
      toast.success(
        `${result.importedCount} ${result.importedCount === 1 ? "compromisso importado" : "compromissos importados"} para a sua agenda.`,
      );
      handleReset();
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível importar os eventos.");
    },
  });

  function handleReset() {
    setSourceKind("none");
    setFileName("");
    setPageCount(0);
    setRawText("");
    setImageDataUrl("");
    setShowRawText(false);
    setErrorMessage("");
    setDrafts([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const runImageVisionParse = useCallback(async (dataUrl: string, year: number) => {
    setErrorMessage("");
    setAiOrganizing(true);
    try {
      const res = await organizeAgendaImageWithAi({
        data: { imageDataUrl: dataUrl, defaultYear: year },
      });
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.drafts.length === 0) {
        setErrorMessage(
          "Não encontramos datas e eventos legíveis nesta imagem. Verifique se o print está nítido.",
        );
      } else {
        setDrafts(res.drafts);
        toast.success(
          `Imagem lida! ${res.drafts.length} ${res.drafts.length === 1 ? "item encontrado" : "itens encontrados"} para conferência.`,
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Não foi possível ler esta imagem agora.",
      );
    } finally {
      setAiOrganizing(false);
    }
  }, []);

  const processSelectedFile = useCallback(
    async (file: File) => {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const isImage =
        /^image\/(png|jpeg|jpg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);

      if (!isPdf && !isImage) {
        setErrorMessage("Envie um arquivo PDF ou uma imagem (PNG, JPG ou WEBP).");
        return;
      }

      setErrorMessage("");
      setDrafts([]);
      setFileName(file.name || (isImage ? "print-colado.jpg" : "escala.pdf"));

      if (isImage) {
        setSourceKind("image");
        setRawText("");
        setPageCount(0);
        setShowRawText(false);
        setExtracting(true);
        try {
          const prepared = await prepareScheduleImageDataUrl(file);
          setImageDataUrl(prepared.dataUrl);
          setExtracting(false);
          await runImageVisionParse(prepared.dataUrl, targetYear);
        } catch (err) {
          setExtracting(false);
          setImageDataUrl("");
          setErrorMessage(
            err instanceof Error ? err.message : "Não foi possível preparar esta imagem.",
          );
        }
        return;
      }

      // PDF Flow
      setSourceKind("pdf");
      setImageDataUrl("");
      setExtracting(true);
      try {
        const result = await extractTextFromPdfFile(file);
        setRawText(result.text);
        setPageCount(result.pageCount);

        const localDrafts = parseScheduleTextToEvents(result.text, targetYear);
        setDrafts(localDrafts);

        if (localDrafts.length > 0) {
          toast.success(
            `PDF lido (${result.pageCount} pág.): ${localDrafts.length} itens encontrados para conferência.`,
          );
        } else {
          setShowRawText(true);
          toast.info(
            "PDF lido, mas o formato da tabela não foi reconhecido automaticamente. Você pode usar 'Organizar com IA' ou ajustar o texto.",
          );
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Não foi possível ler este arquivo PDF.",
        );
        setDrafts([]);
      } finally {
        setExtracting(false);
      }
    },
    [runImageVisionParse, targetYear],
  );

  // Support Ctrl+V pasting a screenshot directly while the dialog is open
  useEffect(() => {
    if (!open) return;
    function onPaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void processSelectedFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open, processSelectedFile]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void processSelectedFile(file);
  }

  function handleLocalReparse() {
    if (!rawText.trim()) {
      setErrorMessage("Envie um PDF, uma imagem ou cole o texto da escala primeiro.");
      return;
    }
    setErrorMessage("");
    const parsed = parseScheduleTextToEvents(rawText, targetYear);
    setDrafts(parsed);
    if (parsed.length === 0) {
      setErrorMessage(
        "Nenhuma data no formato brasileiro foi identificada automaticamente. Tente 'Organizar com IA (opcional)' para tabelas complexas.",
      );
    } else {
      toast.success(`${parsed.length} itens identificados.`);
    }
  }

  async function handleAiOrganizeText() {
    if (!rawText.trim()) {
      setErrorMessage("Envie um PDF ou cole o texto antes de organizar com IA.");
      return;
    }
    setErrorMessage("");
    setAiOrganizing(true);
    try {
      const res = await organizeAgendaPdfWithAi({
        data: { rawText: rawText.slice(0, 28000), defaultYear: targetYear },
      });
      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.drafts.length === 0) {
        setErrorMessage("A IA não encontrou eventos com datas válidas neste texto.");
      } else {
        setDrafts(res.drafts);
        toast.success(`IA organizou ${res.drafts.length} itens. Revise antes de importar.`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Não foi possível organizar com IA agora.",
      );
    } finally {
      setAiOrganizing(false);
    }
  }

  function updateDraft(tempId: string, patch: Partial<ImportedEventDraft>) {
    setDrafts((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item)),
    );
  }

  function removeDraft(tempId: string) {
    setDrafts((prev) => prev.filter((item) => item.tempId !== tempId));
  }

  function toggleAll(selected: boolean) {
    setDrafts((prev) => prev.map((item) => ({ ...item, selected })));
  }

  function handleConfirmImport() {
    const selectedDrafts = drafts.filter((item) => item.selected);
    if (selectedDrafts.length === 0) {
      toast.error("Marque pelo menos um item para importar.");
      return;
    }

    const validatedEvents: Parameters<typeof importChurchEvents>[0]["data"]["events"] = [];
    for (const item of selectedDrafts) {
      const parsed = churchEventInput.omit({ id: true }).safeParse({
        title: item.title,
        event_type: item.event_type,
        event_date: item.event_date,
        end_date: item.end_date || null,
        event_time: item.event_time,
        preacher: item.preacher,
        elder_on_duty: item.elder_on_duty,
        location: item.location,
        notes: item.notes,
      });
      if (!parsed.success) {
        toast.error(
          `Confira "${item.title || "item sem título"}": ${parsed.error.issues[0]?.message ?? "dados inválidos."}`,
        );
        return;
      }
      validatedEvents.push(parsed.data);
    }

    importMutation.mutate(validatedEvents);
  }

  const selectedCount = drafts.filter((item) => item.selected).length;
  const busy = extracting || aiOrganizing;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !importMutation.isPending) {
          onOpenChange(false);
        } else {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <FileUp className="h-5 w-5 text-primary" />
            Importar Escala ou Calendário (PDF ou Imagem)
          </DialogTitle>
          <DialogDescription>
            Envie um <strong>PDF</strong>, uma <strong>foto/print (PNG, JPG, WEBP)</strong> ou cole
            um print do WhatsApp com <strong>Ctrl + V</strong>. Você revisa todos os itens antes de
            salvar na agenda.
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Upload PDF or Image + Year */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-border bg-muted/35 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                {sourceKind === "pdf" && fileName
                  ? `${fileName} (${pageCount} ${pageCount === 1 ? "página" : "páginas"})`
                  : sourceKind === "image" && fileName
                    ? `Imagem: ${fileName}`
                    : "Escolha um PDF, foto/print ou pressione Ctrl + V"}
              </p>
              <p className="text-xs text-muted-foreground">
                PDFs usam leitura local gratuita (com opção de IA); imagens usam leitura visual por
                IA para extrair tabelas e datas (até 15 MB).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="import-year" className="text-xs text-muted-foreground">
                  Ano padrão:
                </Label>
                <Input
                  id="import-year"
                  type="number"
                  min={2020}
                  max={2100}
                  value={targetYear}
                  onChange={(e) =>
                    setTargetYear(Number.parseInt(e.target.value, 10) || defaultYear)
                  }
                  className="h-9 w-22 rounded-xl bg-card text-sm"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5 rounded-xl bg-card"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {extracting
                  ? "Lendo arquivo..."
                  : aiOrganizing
                    ? "Analisando..."
                    : fileName
                      ? "Trocar arquivo"
                      : "PDF ou Imagem"}
              </Button>
            </div>
          </div>

          {/* Image Preview Bar when an image is selected */}
          {sourceKind === "image" && imageDataUrl && (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={imageDataUrl}
                  alt="Prévia da imagem importada"
                  className="h-16 w-20 rounded-xl border border-border object-cover"
                />
                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                    Imagem pronta para leitura
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Se você alterou o ano padrão acima, clique em reler imagem.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void runImageVisionParse(imageDataUrl, targetYear)}
                className="gap-1.5 self-start rounded-xl border-lavender-foreground/30 bg-lavender text-xs text-lavender-foreground hover:bg-lavender/80 sm:self-auto"
              >
                {aiOrganizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {aiOrganizing ? "Lendo imagem..." : "Reler imagem com IA"}
              </Button>
            </div>
          )}

          {/* Toggle raw text / paste manually + optional AI organizer for PDF/text */}
          {sourceKind !== "image" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowRawText((prev) => !prev)}
                className="cursor-pointer text-xs font-medium text-primary hover:underline"
              >
                {showRawText
                  ? "Ocultar texto extraído / manual"
                  : rawText
                    ? "Ver ou editar texto extraído do PDF"
                    : "Ou colar texto da escala manualmente"}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {rawText && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleLocalReparse}
                      disabled={busy}
                      className="h-8 gap-1.5 rounded-xl text-xs"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Leitura automática (grátis)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleAiOrganizeText()}
                      disabled={busy}
                      className="h-8 gap-1.5 rounded-xl border-lavender-foreground/30 bg-lavender text-xs text-lavender-foreground hover:bg-lavender/80"
                      title="Opcional: usa a IA do site para interpretar tabelas complexas"
                    >
                      {aiOrganizing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {aiOrganizing ? "Organizando com IA..." : "Organizar com IA (opcional)"}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {showRawText && sourceKind !== "image" && (
            <div className="space-y-2">
              <Textarea
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Cole aqui o texto de uma escala ou calendário (ex.: 07/03/2027 - Culto Divino - Pr. Lucas) e clique em 'Identificar datas'..."
                className="rounded-xl font-mono text-xs"
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleLocalReparse}
                  className="gap-1.5 rounded-xl text-xs"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Identificar datas neste texto
                </Button>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {/* Review Extracted Drafts */}
          {drafts.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Conferência antes de importar
                  </h3>
                  <Badge variant="secondary" className="rounded-full text-xs">
                    {selectedCount} de {drafts.length} selecionados
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleAll(true)}
                    className="cursor-pointer font-medium text-primary hover:underline"
                  >
                    Marcar todos
                  </button>
                  <span className="text-muted-foreground">•</span>
                  <button
                    type="button"
                    onClick={() => toggleAll(false)}
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Desmarcar todos
                  </button>
                </div>
              </div>

              <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                {drafts.map((item) => (
                  <div
                    key={item.tempId}
                    className={cn(
                      "rounded-2xl border p-3 transition-colors",
                      item.selected
                        ? "border-primary/30 bg-card"
                        : "border-border/60 bg-muted/30 opacity-65",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.selected}
                        onClick={() => updateDraft(item.tempId, { selected: !item.selected })}
                        className={cn(
                          "mt-1.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border",
                          item.selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background",
                        )}
                        aria-label={`Selecionar ${item.title}`}
                      >
                        {item.selected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                      </button>

                      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                        <Input
                          value={item.title}
                          onChange={(e) => updateDraft(item.tempId, { title: e.target.value })}
                          placeholder="Título do evento ou culto"
                          className="h-8 rounded-lg text-xs sm:col-span-5"
                        />
                        <Input
                          type="date"
                          value={item.event_date}
                          onChange={(e) => updateDraft(item.tempId, { event_date: e.target.value })}
                          className="h-8 rounded-lg text-xs sm:col-span-3"
                        />
                        <select
                          value={item.event_type}
                          onChange={(e) =>
                            updateDraft(item.tempId, {
                              event_type: e.target.value as ChurchEventType,
                            })
                          }
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs sm:col-span-4"
                        >
                          {EVENT_TYPE_VALUES.map((type) => (
                            <option key={type} value={type}>
                              {EVENT_TYPE_LABELS[type]}
                            </option>
                          ))}
                        </select>

                        <Input
                          value={item.preacher}
                          onChange={(e) => updateDraft(item.tempId, { preacher: e.target.value })}
                          placeholder="Pregador (opcional)"
                          className="h-8 rounded-lg text-xs sm:col-span-4"
                        />
                        <Input
                          value={item.elder_on_duty}
                          onChange={(e) =>
                            updateDraft(item.tempId, { elder_on_duty: e.target.value })
                          }
                          placeholder="Ancião de plantão (opcional)"
                          className="h-8 rounded-lg text-xs sm:col-span-4"
                        />
                        <Input
                          value={item.event_time}
                          onChange={(e) => updateDraft(item.tempId, { event_time: e.target.value })}
                          placeholder="Hora (ex.: 09:00)"
                          className="h-8 rounded-lg text-xs sm:col-span-2"
                        />
                        <Input
                          type="date"
                          value={item.end_date}
                          onChange={(e) => updateDraft(item.tempId, { end_date: e.target.value })}
                          title="Data final (para eventos de vários dias)"
                          className="h-8 rounded-lg text-xs sm:col-span-2"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeDraft(item.tempId)}
                        className="mt-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Remover item da lista"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={importMutation.isPending}
            className="rounded-xl"
          >
            Fechar
          </Button>
          <Button
            type="button"
            disabled={selectedCount === 0 || importMutation.isPending}
            onClick={handleConfirmImport}
            className="gap-2 rounded-xl"
          >
            {importMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Importar {selectedCount > 0 ? `${selectedCount} itens` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
