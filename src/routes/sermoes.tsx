import { createFileRoute } from "@tanstack/react-router";
import { DocumentLibrary } from "@/components/document-library";

export const Route = createFileRoute("/sermoes")({
  head: () => ({
    meta: [
      { title: "Sermões — Meu Refúgio" },
      {
        name: "description",
        content: "Prepare, organize e aperfeiçoe seus esboços e sermões.",
      },
    ],
  }),
  component: SermonsPage,
});

function SermonsPage() {
  return (
    <DocumentLibrary
      title="Sermões"
      subtitle="Esboços, mensagens e estudos preparados para compartilhar com clareza."
      kind="sermon"
      createKind="sermon"
      createLabel="Novo sermão"
    />
  );
}
