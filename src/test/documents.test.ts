import { describe, expect, it } from "vitest";
import {
  appendSuggestion,
  buildAssistancePrompt,
  countWords,
  documentInput,
  examples,
  getDocumentExcerpt,
  getExampleById,
  isExampleDocument,
  kindLabel,
} from "@/lib/documents";

describe("Escrita pessoal e ajuda opcional", () => {
  it("preserva as palavras da pessoa ao adicionar uma sugestão", () => {
    expect(appendSuggestion("Minha reflexão pessoal.", "Sugestão opcional.")).toBe(
      "Minha reflexão pessoal.\n\nSugestão opcional.",
    );
  });

  it("insere a sugestão mesmo quando o texto inicial está vazio", () => {
    expect(appendSuggestion("", "Sugestão inicial.")).toBe("Sugestão inicial.");
  });

  it("não altera o texto quando a sugestão está em branco", () => {
    expect(appendSuggestion("Texto original.", "   ")).toBe("Texto original.");
  });

  it("não aceita um texto sem título", () => {
    expect(
      documentInput.safeParse({
        kind: "sermon",
        title: "  ",
        reference: "João 3:16",
        content: "Texto",
        favorite: false,
      }).success,
    ).toBe(false);
  });

  it("solicita sugestões de sermão sem assumir uma denominação", () => {
    const prompt = buildAssistancePrompt({
      kind: "sermon",
      reference: "João 3:16",
      content: "Minhas palavras",
      request: "Ajude a organizar",
    });
    expect(prompt).toContain("Não assuma uma denominação");
    expect(prompt).toContain("Minhas palavras");
    expect(prompt).toContain("três pontos");
  });

  it("identifica exemplos públicos corretamente", () => {
    expect(examples.length).toBeGreaterThanOrEqual(3);
    expect(isExampleDocument("example-1")).toBe(true);
    expect(isExampleDocument("00000000-0000-4000-8000-000000000001")).toBe(false);
    expect(getExampleById("example-2")?.kind).toBe("sermon");
  });

  it("formata rótulos, resumo e contagem de palavras", () => {
    expect(kindLabel("meditation")).toBe("Meditação");
    expect(kindLabel("sermon")).toBe("Sermão");
    expect(countWords("Graça e paz no caminho")).toBe(5);
    expect(countWords("   ")).toBe(0);
    expect(getDocumentExcerpt("   ")).toBe("Sem conteúdo escrito ainda.");
  });
});
