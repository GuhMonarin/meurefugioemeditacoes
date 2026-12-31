import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  CheckCircle2,
  Edit3,
  HeartHandshake,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
  formatDateBr,
  PRAYER_CATEGORY_LABELS,
  PRAYER_CATEGORY_VALUES,
  prayerRequestInput,
  type PrayerCategory,
  type PrayerRequest,
} from "@/lib/ministry";
import {
  deletePrayerRequest,
  listPrayerRequests,
  savePrayerRequest,
  togglePrayerStatus,
} from "@/lib/ministry.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/oracoes")({
  head: () => ({
    meta: [
      { title: "Pedidos de Oração — Meu Refúgio" },
      {
        name: "description",
        content:
          "Caderno privado para interceder pelos irmãos, registrar pedidos e celebrar orações respondidas.",
      },
    ],
  }),
  component: PrayerRequestsPage,
});

type FilterStatus = "praying" | "answered" | "all";

function PrayerRequestsPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<FilterStatus>("praying");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchText, setSearchText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PrayerRequest | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PrayerRequest | null>(null);

  // Form state
  const [personName, setPersonName] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PrayerCategory>("igreja");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"praying" | "answered">("praying");

  const query = useQuery({
    queryKey: ["prayer-requests", { statusFilter, categoryFilter, searchText }],
    enabled: Boolean(user),
    queryFn: () =>
      listPrayerRequests({
        data: {
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          ...(categoryFilter !== "all" ? { category: categoryFilter } : {}),
          q: searchText,
        },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Parameters<typeof savePrayerRequest>[0]["data"]) =>
      savePrayerRequest({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prayer-requests"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(editing ? "Pedido atualizado." : "Pedido salvo no seu caderno de oração.");
      setDialogOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar o pedido.");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (item: PrayerRequest) =>
      togglePrayerStatus({
        data: { id: item.id, status: item.status === "answered" ? "praying" : "answered" },
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["prayer-requests"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success(
        updated.status === "answered"
          ? "Glória a Deus! Pedido marcado como respondido."
          : "Pedido retornado para a lista em oração.",
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deletePrayerRequest({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["prayer-requests"] });
      queryClient.invalidateQueries({ queryKey: ["ministry-summary"] });
      toast.success("Pedido excluído.");
      setPendingDelete(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    },
  });

  function openNewDialog() {
    setEditing(null);
    setPersonName("");
    setTitle("");
    setCategory("igreja");
    setNotes("");
    setStatus("praying");
    setDialogOpen(true);
  }

  function openEditDialog(item: PrayerRequest) {
    setEditing(item);
    setPersonName(item.person_name);
    setTitle(item.title);
    const validCat = PRAYER_CATEGORY_VALUES.includes(item.category as PrayerCategory)
      ? (item.category as PrayerCategory)
      : "igreja";
    setCategory(validCat);
    setNotes(item.notes);
    setStatus(item.status === "answered" ? "answered" : "praying");
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = prayerRequestInput.safeParse({
      ...(editing ? { id: editing.id } : {}),
      person_name: personName,
      title,
      category,
      notes,
      status,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }
    saveMutation.mutate(parsed.data);
  }

  const rows = query.data ?? [];

  return (
    <div className="page-container space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
            <HeartHandshake className="h-3.5 w-3.5" />
            Cuidado Pastoral
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Caderno de Pedidos de Oração
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Registre pedidos da igreja, das visitas e da sua família para interceder por cada irmão
            pelo nome.
          </p>
        </div>

        {user && (
          <Button onClick={openNewDialog} className="gap-2 self-start rounded-xl sm:self-auto">
            <Plus className="h-4 w-4" />
            Novo pedido
          </Button>
        )}
      </div>

      {authLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : !user ? (
        <PrivateToolGate
          title="Seu caderno privado de intercessão"
          description="Entre na sua conta para anotar pedidos de oração da igreja e das visitas, organizar por categoria e registrar as respostas de Deus."
          redirectPath="/oracoes"
        />
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-muted p-1">
                {(
                  [
                    { id: "praying", label: "Em oração" },
                    { id: "answered", label: "Respondidos" },
                    { id: "all", label: "Todos" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                      statusFilter === tab.id
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                aria-label="Filtrar por categoria"
                className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="all">Todas categorias</option>
                {PRAYER_CATEGORY_VALUES.map((cat) => (
                  <option key={cat} value={cat}>
                    {PRAYER_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Buscar por pessoa ou motivo..."
                className="h-9 rounded-xl bg-card pl-10 text-sm"
              />
            </div>
          </div>

          {/* List */}
          {query.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <HeartHandshake className="mx-auto h-9 w-9 text-primary/60" />
              <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                Nenhum pedido nesta lista
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                {searchText
                  ? `Não encontramos pedidos para "${searchText}".`
                  : statusFilter === "answered"
                    ? "Quando Deus responder a uma oração, marque o pedido como respondido para guardar esse testemunho."
                    : "Adicione pedidos da igreja, de irmãos enfermos ou da sua família para manter sua intercessão organizada."}
              </p>
              {!searchText && statusFilter !== "answered" && (
                <Button onClick={openNewDialog} className="mt-5 gap-2 rounded-xl">
                  <Plus className="h-4 w-4" />
                  Registrar primeiro pedido
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {rows.map((item) => {
                const isAnswered = item.status === "answered";
                const catLabel =
                  PRAYER_CATEGORY_LABELS[item.category as PrayerCategory] ?? item.category;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {catLabel}
                          </Badge>
                          {isAnswered && (
                            <Badge className="gap-1 rounded-full bg-emerald-600/15 text-[11px] text-emerald-700 hover:bg-emerald-600/20 dark:text-emerald-300">
                              <Sparkles className="h-3 w-3" />
                              Respondido
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditDialog(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Editar pedido"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Excluir pedido"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {item.person_name && (
                        <p className="mt-2.5 text-xs font-semibold text-gold">{item.person_name}</p>
                      )}
                      <h2 className="mt-0.5 font-serif text-lg font-semibold text-foreground">
                        {item.title}
                      </h2>
                      {item.notes && (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="text-xs text-muted-foreground">
                        {isAnswered && item.answered_at
                          ? `Respondido em ${formatDateBr(item.answered_at)}`
                          : `Registrado em ${formatDateBr(item.created_at)}`}
                      </span>

                      <Button
                        type="button"
                        size="sm"
                        variant={isAnswered ? "ghost" : "outline"}
                        disabled={toggleMutation.isPending}
                        onClick={() => toggleMutation.mutate(item)}
                        className="h-8 gap-1.5 rounded-xl text-xs"
                      >
                        {isAnswered ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Voltar p/ oração
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                            Marcar respondido
                          </>
                        )}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editing ? "Editar pedido de oração" : "Novo pedido de oração"}
            </DialogTitle>
            <DialogDescription>Anotações salvas de forma privada na sua conta.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prayer-person">Pessoa ou família</Label>
                <Input
                  id="prayer-person"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Ex.: Irmã Maria / Família Silva"
                  maxLength={150}
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prayer-category">Categoria</Label>
                <select
                  id="prayer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PrayerCategory)}
                  className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {PRAYER_CATEGORY_VALUES.map((cat) => (
                    <option key={cat} value={cat}>
                      {PRAYER_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-title">Motivo da oração</Label>
              <Input
                id="prayer-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Recuperação após cirurgia"
                maxLength={200}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-notes">Observações ou testemunho (opcional)</Label>
              <Textarea
                id="prayer-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes para lembrar ao orar ou agradecer..."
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
                Salvar pedido
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pedido de oração?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; será removido permanentemente do seu caderno.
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
