import { createFileRoute } from "@tanstack/react-router";
import { DocumentLibrary } from "@/components/document-library";

export const Route = createFileRoute("/meditacoes")({
  head: () => ({
    meta: [
      { title: "Meditações — Meu Refúgio" },
      {
        name: "description",
        content: "Organize e revisite suas meditações pessoais na Bíblia.",
      },
    ],
  }),
  component: MeditationsPage,
});

function MeditationsPage() {
  return (
    <DocumentLibrary
      title="Meditações"
      subtitle="Suas reflexões pessoais, devocionais e anotações na Palavra."
      kind="meditation"
      createKind="meditation"
      createLabel="Nova meditação"
    />
  );
}
