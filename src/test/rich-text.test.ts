import { describe, expect, it } from "vitest";
import {
  domToMarkdown,
  markdownToEditorHtml,
  parseRichBlocks,
  stripRichFormatting,
} from "@/lib/rich-text";

describe("Editor rico de sermões e meditações", () => {
  it("interpreta títulos, subtítulos, negrito, itálico, sublinhado, destaque, citação e listas", () => {
    const md = `# Título Principal

## 1. Confiar no Senhor

Texto com **negrito**, *itálico*, __sublinhado__ e ==destaque==.

> Aquietai-vos e sabei que eu sou Deus.

- Primeiro item
- Segundo item`;

    const blocks = parseRichBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(["h1", "h2", "paragraph", "blockquote", "ul"]);
  });

  it("gera HTML seguro escapando tags perigosas e faz ida-e-volta DOM <-> Markdown", () => {
    const md = `## Introdução\n\nPalavra em **negrito** e ==destaque==.\n\n> Texto bíblico`;
    const html = markdownToEditorHtml(md);

    expect(html).toContain("<h2>Introdução</h2>");
    expect(html).toContain("<strong>negrito</strong>");
    expect(html).toContain("<mark>destaque</mark>");
    expect(html).toContain("<blockquote>Texto bíblico</blockquote>");

    const xssHtml = markdownToEditorHtml(`<script>alert(1)</script> **ok**`);
    expect(xssHtml).not.toContain("<script>");
    expect(xssHtml).toContain("&lt;script&gt;");

    const container = document.createElement("div");
    container.innerHTML = html;
    expect(domToMarkdown(container)).toBe(md);
  });

  it("remove marcações ao gerar resumo e contagem de palavras", () => {
    const clean = stripRichFormatting("## Subtítulo\n\nUm **texto** com ==destaque== e *itálico*.");
    expect(clean).toBe("Subtítulo\n\nUm texto com destaque e itálico.");
  });
});
