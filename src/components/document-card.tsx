import { Link } from "@tanstack/react-router";
import { BookOpen, Mic2, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  formatDocumentDate,
  getDocumentExcerpt,
  isExampleDocument,
  kindLabel,
  type Document,
} from "@/lib/documents";
import { cn } from "@/lib/utils";

interface DocumentCardProps {
  document: Document;
  onToggleFavorite?: ((doc: Document) => void) | undefined;
  onRequestDelete?: ((doc: Document) => void) | undefined;
  favoritePending?: boolean | undefined;
}

export function DocumentCard({
  document,
  onToggleFavorite,
  onRequestDelete,
  favoritePending = false,
}: DocumentCardProps) {
  const isExample = isExampleDocument(document.id);
  const isSermon = document.kind === "sermon";
  const excerpt = getDocumentExcerpt(document.content);
  const updatedLabel = formatDocumentDate(document.updated_at);

  const linkSearch = isExample ? { example: document.id } : { id: document.id };

  return (
    <article className="document-card group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className={cn(
                "gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                isSermon
                  ? "bg-amber-50 text-amber-900 border-amber-200/70 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/50"
                  : "bg-secondary text-secondary-foreground",
              )}
            >
              {isSermon ? <Mic2 className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
              {kindLabel(document.kind)}
            </Badge>

            {isExample && (
              <Badge
                variant="outline"
                className="rounded-full border-dashed border-muted-foreground/40 px-2 py-0.5 text-[11px] font-normal text-muted-foreground"
              >
                Exemplo
              </Badge>
            )}
          </div>

          {!isExample && (
            <div className="flex items-center gap-1">
              {onToggleFavorite && (
                <button
                  type="button"
                  disabled={favoritePending}
                  onClick={() => onToggleFavorite(document)}
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-muted",
                    document.favorite
                      ? "text-gold"
                      : "text-muted-foreground/60 hover:text-foreground",
                  )}
                  aria-label={document.favorite ? "Remover dos favoritos" : "Marcar como favorito"}
                  title={document.favorite ? "Remover dos favoritos" : "Marcar como favorito"}
                >
                  <Star className="h-4 w-4" fill={document.favorite ? "currentColor" : "none"} />
                </button>
              )}

              {onRequestDelete && (
                <button
                  type="button"
                  onClick={() => onRequestDelete(document)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/60 opacity-100 transition-colors hover:bg-destructive/10 hover:text-destructive md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                  aria-label={`Excluir "${document.title}"`}
                  title="Excluir texto"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>

        <Link to="/escrever" search={linkSearch} className="block focus:outline-hidden">
          {document.reference && (
            <p className="mb-1 text-xs font-medium tracking-wide text-gold">{document.reference}</p>
          )}
          <h3 className="font-serif text-lg leading-snug font-semibold text-foreground transition-colors group-hover:text-primary">
            {document.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {excerpt}
          </p>
        </Link>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
        <span>{isExample ? "Leitura de exemplo" : `Atualizado em ${updatedLabel}`}</span>
        <Link
          to="/escrever"
          search={linkSearch}
          className="font-medium text-primary hover:underline"
        >
          {isExample ? "Visualizar" : "Abrir"}
        </Link>
      </div>
    </article>
  );
}
