import { useState } from "react";
import { BookOpen, Clock, FileText, Mic2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MINISTRY_TEMPLATES, type MinistryTemplate } from "@/lib/documents";
import { cn } from "@/lib/utils";

interface TemplatePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasExistingContent: boolean;
  onSelectTemplate: (template: MinistryTemplate, mode: "replace" | "append") => void;
}

export function TemplatePickerDialog({
  open,
  onOpenChange,
  hasExistingContent,
  onSelectTemplate,
}: TemplatePickerDialogProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<MinistryTemplate | null>(null);

  function handleChoose(template: MinistryTemplate) {
    if (!hasExistingContent) {
      onSelectTemplate(template, "replace");
      onOpenChange(false);
      return;
    }
    setSelectedTemplate(template);
  }

  function handleConfirmMode(mode: "replace" | "append") {
    if (!selectedTemplate) return;
    onSelectTemplate(selectedTemplate, mode);
    setSelectedTemplate(null);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setSelectedTemplate(null);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <FileText className="h-5 w-5 text-primary" />
            Modelos prontos para o ministério
          </DialogTitle>
          <DialogDescription>
            Escolha uma estrutura inicial para Culto de Sábado, Quarta, Pôr do Sol, Pequeno Grupo ou
            Santa Ceia. Nada é inserido sem a sua confirmação.
          </DialogDescription>
        </DialogHeader>

        {selectedTemplate ? (
          <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-5">
            <div>
              <p className="text-xs font-medium text-primary">{selectedTemplate.occasion}</p>
              <h3 className="mt-0.5 font-serif text-lg font-semibold text-foreground">
                {selectedTemplate.name}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Seu editor já possui texto escrito. Como você prefere aplicar este modelo?
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                onClick={() => handleConfirmMode("append")}
                className="rounded-xl"
              >
                Adicionar ao final do meu texto
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleConfirmMode("replace")}
                className="rounded-xl"
              >
                Substituir rascunho atual
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSelectedTemplate(null)}
                className="rounded-xl"
              >
                Voltar aos modelos
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {MINISTRY_TEMPLATES.map((template) => {
              const isSermon = template.kind === "sermon";
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleChoose(template)}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-border bg-card p-4 text-left transition-all hover:border-primary/40 hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "gap-1 rounded-full text-[11px]",
                          isSermon
                            ? "bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                            : "bg-secondary text-secondary-foreground",
                        )}
                      >
                        {isSermon ? <Mic2 className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
                        {template.occasion}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />~{template.suggestedDurationMinutes} min
                      </span>
                    </div>

                    <h3 className="mt-2.5 font-serif text-base font-semibold text-foreground group-hover:text-primary">
                      {template.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {template.description}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] font-medium text-gold">
                    Sugestão de texto: {template.suggestedReference}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
