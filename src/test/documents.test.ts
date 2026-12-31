import { describe, expect, it } from "vitest";
import { CEREMONY_GUIDES } from "@/lib/ceremonies";
import {
  appendSuggestion,
  buildAssistancePrompt,
  countWords,
  documentInput,
  estimateReadingMinutes,
  examples,
  formatDurationSeconds,
  formatPulpitExportText,
  getDocumentExcerpt,
  getExampleById,
  getMinistryTemplateById,
  isExampleDocument,
  kindLabel,
  MINISTRY_TEMPLATES,
  parsePulpitBlocks,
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
    expect(estimateReadingMinutes("palavra ".repeat(260))).toBe(2);
    expect(estimateReadingMinutes("")).toBe(0);
  });
});

describe("Ferramentas ministeriais e Modo Púlpito", () => {
  it("disponibiliza modelos prontos para Culto de Sábado, Quarta, Pôr do Sol e Pequeno Grupo", () => {
    expect(MINISTRY_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    expect(getMinistryTemplateById("culto-sabado")?.kind).toBe("sermon");
    expect(getMinistryTemplateById("culto-quarta")?.kind).toBe("sermon");
    expect(getMinistryTemplateById("por-do-sol")?.kind).toBe("meditation");
    expect(getMinistryTemplateById("pequeno-grupo")?.kind).toBe("meditation");
  });

  it("identifica títulos e tópicos numerados no Modo Púlpito", () => {
    const blocks = parsePulpitBlocks(
      "Introdução\nDeus nos chama à paz.\n\n1. Confiar no Senhor\nMesmo nos dias difíceis.",
    );
    expect(blocks).toEqual([
      { type: "heading", text: "Introdução" },
      { type: "paragraph", text: "Deus nos chama à paz." },
      { type: "heading", text: "1. Confiar no Senhor" },
      { type: "paragraph", text: "Mesmo nos dias difíceis." },
    ]);
  });

  it("formata o cronômetro do púlpito e exportação de texto", () => {
    expect(formatDurationSeconds(0)).toBe("00:00");
    expect(formatDurationSeconds(185)).toBe("03:05");
    expect(formatDurationSeconds(3661)).toBe("1:01:01");

    const exported = formatPulpitExportText({
      kind: "sermon",
      title: "Esperança viva",
      reference: "Hebreus 11:1",
      content: "Introdução\nConfiamos em Deus.",
    });
    expect(exported).toContain("MEU REFÚGIO — SERMÃO");
    expect(exported).toContain("Esperança viva");
    expect(exported).toContain("Referência bíblica: Hebreus 11:1");
  });

  it("inclui guias e checklists completos de cerimônias especiais", () => {
    const ids = CEREMONY_GUIDES.map((guide) => guide.id);
    expect(ids).toContain("santa-ceia");
    expect(ids).toContain("uncao-enfermos");
    expect(ids).toContain("dedicacao-criancas");
    expect(ids).toContain("apoio-batismo");
    expect(ids).toContain("recepcao-sabado");
    expect(ids).toContain("cerimonia-funebre");
    for (const guide of CEREMONY_GUIDES) {
      expect(guide.biblicalReferences.length).toBeGreaterThan(0);
      expect(guide.checklist.length).toBeGreaterThan(0);
    }
  });
});
