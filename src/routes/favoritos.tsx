import { createFileRoute } from "@tanstack/react-router";
import { DocumentLibrary } from "@/components/document-library";

export const Route = createFileRoute("/favoritos")({
  head: () => ({
    meta: [
      { title: "Favoritos — Meu Refúgio" },
      {
        name: "description",
        content: "Acesse rapidamente suas meditações e sermões favoritos.",
      },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  return (
    <DocumentLibrary
      title="Favoritos"
      subtitle="Meditações e sermões marcados com estrela para voltar sempre que precisar."
      favoritesOnly
      createLabel="Novo texto"
    />
  );
}
