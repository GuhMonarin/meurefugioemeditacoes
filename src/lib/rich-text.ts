export type InlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; children: InlineToken[] }
  | { type: "italic"; children: InlineToken[] }
  | { type: "underline"; children: InlineToken[] }
  | { type: "highlight"; children: InlineToken[] };

export type RichBlock =
  | { type: "h1"; children: InlineToken[] }
  | { type: "h2"; children: InlineToken[] }
  | { type: "h3"; children: InlineToken[] }
  | { type: "blockquote"; children: InlineToken[] }
  | { type: "ul"; items: InlineToken[][] }
  | { type: "ol"; items: InlineToken[][] }
  | { type: "paragraph"; children: InlineToken[] };

const INLINE_PATTERN = "(\\*\\*([^*]+?)\\*\\*|==([^=]+?)==|__([^_]+?)__|\\*([^*\\n]+?)\\*)";

export function parseInlineTokens(input: string): InlineToken[] {
  if (!input) return [];
  const regex = new RegExp(INLINE_PATTERN, "g");
  const tokens: InlineToken[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null = regex.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", text: input.slice(lastIndex, match.index) });
    }

    if (match[2] !== undefined) {
      tokens.push({ type: "bold", children: parseInlineTokens(match[2]) });
    } else if (match[3] !== undefined) {
      tokens.push({ type: "highlight", children: parseInlineTokens(match[3]) });
    } else if (match[4] !== undefined) {
      tokens.push({ type: "underline", children: parseInlineTokens(match[4]) });
    } else if (match[5] !== undefined) {
      tokens.push({ type: "italic", children: parseInlineTokens(match[5]) });
    }

    lastIndex = match.index + match[0].length;
    match = regex.exec(input);
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", text: input.slice(lastIndex) });
  }

  return tokens;
}

const LEGACY_HEADING_PATTERN =
  /^(introdução|contexto|contexto bíblico|contexto do texto|conclusão|aplicação|aplicação prática|aplicação para hoje|apelo|apelo e conclusão|oração|oração final|reflexão|reflexão pessoal|quebra-gelo|leitura bíblica|perguntas|boas-vindas|momento de oração|encerramento|gratidão)/i;

export function parseRichBlocks(markdown: string, inferPlainHeadings = false): RichBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: RichBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Explicit Markdown headings
    const h3 = /^###\s+(.+)$/.exec(trimmed);
    if (h3?.[1]) {
      blocks.push({ type: "h3", children: parseInlineTokens(h3[1].trim()) });
      i++;
      continue;
    }

    const h2 = /^##\s+(.+)$/.exec(trimmed);
    if (h2?.[1]) {
      blocks.push({ type: "h2", children: parseInlineTokens(h2[1].trim()) });
      i++;
      continue;
    }

    const h1 = /^#\s+(.+)$/.exec(trimmed);
    if (h1?.[1]) {
      blocks.push({ type: "h1", children: parseInlineTokens(h1[1].trim()) });
      i++;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test((lines[i] ?? "").trim())) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({
        type: "blockquote",
        children: parseInlineTokens(quoteLines.join(" ").trim()),
      });
      continue;
    }

    // Unordered list
    if (/^[-•]\s+/.test(trimmed)) {
      const items: InlineToken[][] = [];
      while (i < lines.length && /^[-•]\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^[-•]\s+/, "");
        items.push(parseInlineTokens(text));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list (only treat consecutive 1., 2., ... items as a list, or single when not a sermon point heading)
    if (/^\d+\.\s+/.test(trimmed)) {
      const startIndex = i;
      const items: InlineToken[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^\d+\.\s+/, "");
        items.push(parseInlineTokens(text));
        i++;
      }
      // If it's a single numbered line and inferPlainHeadings is true (e.g. "1. Confiar em Deus" followed by paragraph),
      // treat it as a clear sermon point heading in Pulpit Mode.
      if (
        items.length === 1 &&
        inferPlainHeadings &&
        trimmed.length <= 90 &&
        !trimmed.endsWith(".")
      ) {
        blocks.push({ type: "h2", children: parseInlineTokens((lines[startIndex] ?? "").trim()) });
      } else {
        blocks.push({ type: "ol", items });
      }
      continue;
    }

    // Legacy plain-text heading inference (used in Pulpit Mode for older unformatted documents)
    if (
      inferPlainHeadings &&
      trimmed.length <= 90 &&
      !trimmed.endsWith(".") &&
      LEGACY_HEADING_PATTERN.test(trimmed)
    ) {
      blocks.push({ type: "h2", children: parseInlineTokens(trimmed) });
      i++;
      continue;
    }

    blocks.push({ type: "paragraph", children: parseInlineTokens(trimmed) });
    i++;
  }

  return blocks;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineTokensToHtml(tokens: InlineToken[]): string {
  return tokens
    .map((token) => {
      switch (token.type) {
        case "text":
          return escapeHtml(token.text);
        case "bold":
          return `<strong>${inlineTokensToHtml(token.children)}</strong>`;
        case "italic":
          return `<em>${inlineTokensToHtml(token.children)}</em>`;
        case "underline":
          return `<u>${inlineTokensToHtml(token.children)}</u>`;
        case "highlight":
          return `<mark>${inlineTokensToHtml(token.children)}</mark>`;
      }
    })
    .join("");
}

/**
 * Converts our clean Markdown text into strict, XSS-safe HTML for the WYSIWYG editor.
 */
export function markdownToEditorHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  const blocks = parseRichBlocks(markdown, false);
  return blocks
    .map((block) => {
      switch (block.type) {
        case "h1":
          return `<h1>${inlineTokensToHtml(block.children)}</h1>`;
        case "h2":
          return `<h2>${inlineTokensToHtml(block.children)}</h2>`;
        case "h3":
          return `<h3>${inlineTokensToHtml(block.children)}</h3>`;
        case "blockquote":
          return `<blockquote>${inlineTokensToHtml(block.children)}</blockquote>`;
        case "ul":
          return `<ul>${block.items.map((item) => `<li>${inlineTokensToHtml(item)}</li>`).join("")}</ul>`;
        case "ol":
          return `<ol>${block.items.map((item) => `<li>${inlineTokensToHtml(item)}</li>`).join("")}</ol>`;
        case "paragraph":
          return `<p>${inlineTokensToHtml(block.children)}</p>`;
      }
    })
    .join("");
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? "").replace(/\u00A0/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") return "\n";

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join("");
  if (!inner) return "";

  const trimmed = inner.trim();
  if (!trimmed) return inner;

  const leadingSpace = /^\s+/.exec(inner)?.[0] ?? "";
  const trailingSpace = /\s+$/.exec(inner)?.[0] ?? "";

  if (tag === "strong" || tag === "b") {
    return `${leadingSpace}**${trimmed}**${trailingSpace}`;
  }
  if (tag === "em" || tag === "i") {
    return `${leadingSpace}*${trimmed}*${trailingSpace}`;
  }
  if (tag === "u") {
    return `${leadingSpace}__${trimmed}__${trailingSpace}`;
  }
  if (tag === "mark") {
    return `${leadingSpace}==${trimmed}==${trailingSpace}`;
  }
  return inner;
}

/**
 * Serializes a contentEditable root element back into clean Markdown text.
 */
export function domToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];

  function pushInlineText(raw: string, prefix = "") {
    const cleaned = raw.replace(/\r/g, "").trim();
    if (!cleaned) return;
    if (prefix) {
      blocks.push(`${prefix}${cleaned}`);
    } else {
      blocks.push(cleaned);
    }
  }

  let looseInlineBuffer = "";
  const flushLooseInline = () => {
    if (looseInlineBuffer.trim()) {
      pushInlineText(looseInlineBuffer);
    }
    looseInlineBuffer = "";
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      looseInlineBuffer += (child.textContent ?? "").replace(/\u00A0/g, " ");
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "h1" || tag === "h2" || tag === "h3") {
      flushLooseInline();
      const prefix = tag === "h1" ? "# " : tag === "h2" ? "## " : "### ";
      const text = Array.from(el.childNodes).map(serializeInlineNode).join("").replace(/\n+/g, " ");
      pushInlineText(text, prefix);
      continue;
    }

    if (tag === "blockquote") {
      flushLooseInline();
      const text = Array.from(el.childNodes).map(serializeInlineNode).join("").replace(/\n+/g, " ");
      pushInlineText(text, "> ");
      continue;
    }

    if (tag === "ul" || tag === "ol") {
      flushLooseInline();
      const listLines: string[] = [];
      let index = 1;
      for (const li of Array.from(el.children)) {
        if (li.tagName.toLowerCase() !== "li") continue;
        const itemText = Array.from(li.childNodes)
          .map(serializeInlineNode)
          .join("")
          .replace(/\n+/g, " ")
          .trim();
        if (!itemText) continue;
        listLines.push(tag === "ul" ? `- ${itemText}` : `${index}. ${itemText}`);
        index++;
      }
      if (listLines.length > 0) {
        blocks.push(listLines.join("\n"));
      }
      continue;
    }

    if (tag === "p" || tag === "div") {
      flushLooseInline();
      // Handle nested block elements inside a pasted/browser-created div
      const hasBlockChildren = Array.from(el.children).some((sub) =>
        ["p", "div", "h1", "h2", "h3", "ul", "ol", "blockquote"].includes(
          sub.tagName.toLowerCase(),
        ),
      );
      if (hasBlockChildren) {
        const nested = domToMarkdown(el);
        if (nested) blocks.push(nested);
      } else {
        const text = Array.from(el.childNodes).map(serializeInlineNode).join("");
        pushInlineText(text);
      }
      continue;
    }

    // Inline element directly at root level
    looseInlineBuffer += serializeInlineNode(el);
  }

  flushLooseInline();
  return blocks.join("\n\n").trim();
}

/**
 * Strips Markdown formatting tokens to produce clean plain text for excerpts,
 * word counts, and .txt exports.
 */
export function stripRichFormatting(markdown: string): string {
  return markdown
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/\*\*([^*]+?)\*\*/g, "$1")
    .replace(/==([^=]+?)==/g, "$1")
    .replace(/__([^_]+?)__/g, "$1")
    .replace(/\*([^*\n]+?)\*/g, "$1")
    .trim();
}
