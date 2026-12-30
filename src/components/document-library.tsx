import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronLeft, ChevronRight, Feather, Lock, Search, Star } from "lucide-react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { examples, type Document, type DocumentKind } from "@/lib/documents";
import { deleteDocument, listDocuments, toggleFavoriteDocument } from "@/lib/documents.functions";

interface DocumentLibraryProps {
  title: string;
  subtitle: string;
  kind?: DocumentKind | undefined;
  favoritesOnly?: boolean | undefined;
  createKind?: DocumentKind | undefined;
  createLabel: string;
}

const PAGE_SIZE = 12;

export function DocumentLibrary({
  title,
  subtitle,
  kind,
  favoritesOnly = false,
  createKind,
  createLabel,
}: DocumentLibraryProps) {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(favoritesOnly);
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null);

  useEffect(() => {
    setOnlyFavorites(favoritesOnly);
    setPage(1);
  }, [favoritesOnly, kind]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchText.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const activeFavorites = favoritesOnly || onlyFavorites;

  const documentsQuery = useQuery({
    queryKey: [
      "documents",
      { kind: kind ?? "all", q: debouncedQuery, favorite: activeFavorites, page },
    ],
    enabled: Boolean(user),
    queryFn: () =>
      listDocuments({
        data: {
          ...(kind ? { kind } : {}),
          q: debouncedQuery,
          favorite: activeFavorites,
          page,
        },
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

  const filteredExamples = examples.filter((doc) => {
    if (kind && doc.kind !== kind) return false;
    if (!debouncedQuery) return true;
    const q = debouncedQuery.toLowerCase();
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.reference.toLowerCase().includes(q) ||
      doc.content.toLowerCase().includes(q)
    );
  });

  const rows = documentsQuery.data?.rows ?? [];
  const totalCount = documentsQuery.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
        </div>

        <Button asChild className="gap-2 self-start rounded-xl sm:self-auto">
          <Link to="/escrever" search={createKind ? { kind: createKind } : {}}>
            <Feather className="h-4 w-4" />
            {createLabel}
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Buscar por título, referência bíblica ou palavra..."
            className="h-10 rounded-xl bg-card pl-10"
            aria-label="Buscar textos"
          />
        </div>

        {!favoritesOnly && user && (
          <Button
            type="button"
            variant={onlyFavorites ? "secondary" : "outline"}
            onClick={() => {
              setOnlyFavorites((prev) => !prev);
              setPage(1);
            }}
            className="gap-2 self-start rounded-xl sm:self-auto"
          >
            <Star className="h-4 w-4 text-gold" fill={onlyFavorites ? "currentColor" : "none"} />
            {onlyFavorites ? "Mostrando favoritos" : "Somente favoritos"}
          </Button>
        )}
      </div>

      {/* Body */}
      <div className="mt-7">
        {authLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-52 rounded-2xl" />
            ))}
          </div>
        ) : !user ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-secondary/50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-xs">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Visualização com textos de exemplo
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Estes textos públicos servem apenas como demonstração e não são salvos na sua
                    conta. Entre para criar e guardar sua própria biblioteca privada.
                  </p>
                </div>
              </div>
              <Button asChild size="sm" className="shrink-0 rounded-xl">
                <Link to="/entrar">Entrar para salvar</Link>
              </Button>
            </div>

            {favoritesOnly ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <Star className="mx-auto h-9 w-9 text-gold/70" />
                <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                  Seus favoritos ficam aqui
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Entre na sua conta para marcar meditações e sermões importantes com estrela e
                  revisitá-los com facilidade.
                </p>
                <Button asChild className="mt-5 rounded-xl">
                  <Link to="/entrar">Entrar ou criar conta</Link>
                </Button>
              </div>
            ) : filteredExamples.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredExamples.map((doc) => (
                  <DocumentCard key={doc.id} document={doc} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
                <p className="text-sm text-muted-foreground">
                  Nenhum exemplo corresponde a "{debouncedQuery}".
                </p>
              </div>
            )}
          </div>
        ) : documentsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Skeleton key={item} className="h-52 rounded-2xl" />
            ))}
          </div>
        ) : documentsQuery.isError ? (
          <div className="rounded-2xl border border-destructive/30 bg-card p-6 text-center">
            <p className="text-sm font-medium text-foreground">
              {documentsQuery.error instanceof Error
                ? documentsQuery.error.message
                : "Não foi possível carregar seus textos."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => documentsQuery.refetch()}
              className="mt-4"
            >
              Tentar novamente
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-primary/60" />
            <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
              {debouncedQuery
                ? "Nenhum texto encontrado"
                : activeFavorites
                  ? "Nenhum texto favorito ainda"
                  : "Seu refúgio está pronto para o primeiro texto"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
              {debouncedQuery
                ? `Não encontramos resultados para "${debouncedQuery}". Tente outro termo ou limpe a busca.`
                : activeFavorites
                  ? "Clique na estrela em qualquer meditação ou sermão para mantê-lo sempre à mão."
                  : "Comece registrando uma reflexão pessoal da Palavra ou estruturando seu próximo sermão."}
            </p>
            {!debouncedQuery && !activeFavorites && (
              <Button asChild className="mt-5 gap-2 rounded-xl">
                <Link to="/escrever" search={createKind ? { kind: createKind } : {}}>
                  <Feather className="h-4 w-4" />
                  {createLabel}
                </Link>
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onToggleFavorite={(item) => favoriteMutation.mutate(item)}
                  onRequestDelete={(item) => setPendingDelete(item)}
                  favoritePending={favoriteMutation.isPending}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
                <p className="text-xs text-muted-foreground">
                  Página {page} de {totalPages} ({totalCount}{" "}
                  {totalCount === 1 ? "texto" : "textos"})
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="gap-1"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="gap-1"
                  >
                    Próxima
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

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
