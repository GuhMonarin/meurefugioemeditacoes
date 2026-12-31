import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from "react";
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Underline,
} from "lucide-react";
import { domToMarkdown, markdownToEditorHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

const EDITOR_FONT_SIZES = [15, 17, 19, 22] as const;
const EDITOR_FONT_STORAGE_KEY = "meu-refugio-editor-font-idx";

interface RichDocumentEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
  placeholder: string;
  ariaLabel?: string | undefined;
}

interface ActiveFormats {
  block: "p" | "h1" | "h2" | "h3" | "blockquote";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  highlight: boolean;
  ul: boolean;
  ol: boolean;
}

const DEFAULT_FORMATS: ActiveFormats = {
  block: "p",
  bold: false,
  italic: false,
  underline: false,
  highlight: false,
  ul: false,
  ol: false,
};

function findAncestorTag(node: Node | null, root: HTMLElement, tags: string[]): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const el = current as HTMLElement;
      if (tags.includes(el.tagName.toLowerCase())) {
        return el;
      }
    }
    current = current.parentNode;
  }
  return null;
}

export function RichDocumentEditor({
  value,
  onChange,
  placeholder,
  ariaLabel = "Conteúdo do texto",
}: RichDocumentEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>(value);
  const initializedRef = useRef(false);

  const [formats, setFormats] = useState<ActiveFormats>(DEFAULT_FORMATS);
  const [fontIdx, setFontIdx] = useState(1);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(EDITOR_FONT_STORAGE_KEY);
      if (saved !== null) {
        const parsed = Number.parseInt(saved, 10);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed < EDITOR_FONT_SIZES.length) {
          setFontIdx(parsed);
        }
      }
    } catch {
      // Ignore blocked storage
    }
  }, []);

  function changeFontIdx(next: number) {
    const clamped = Math.max(0, Math.min(EDITOR_FONT_SIZES.length - 1, next));
    setFontIdx(clamped);
    try {
      window.localStorage.setItem(EDITOR_FONT_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore blocked storage
    }
  }

  // Sync external value changes (loading document, applying template, inserting AI suggestion)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (!initializedRef.current || value !== lastEmittedRef.current) {
      el.innerHTML = markdownToEditorHtml(value);
      lastEmittedRef.current = value;
      initializedRef.current = true;
    }
  }, [value]);

  const syncFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const nextMd = domToMarkdown(el);
    lastEmittedRef.current = nextMd;
    onChange(nextMd);
  }, [onChange]);

  const refreshActiveFormats = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const anchor = selection.anchorNode;
    if (!anchor || !el.contains(anchor)) return;

    const blockEl = findAncestorTag(anchor, el, ["h1", "h2", "h3", "blockquote"]);
    const blockTag = blockEl?.tagName.toLowerCase();
    const block: ActiveFormats["block"] =
      blockTag === "h1" || blockTag === "h2" || blockTag === "h3" || blockTag === "blockquote"
        ? blockTag
        : "p";

    const highlight = Boolean(findAncestorTag(anchor, el, ["mark"]));

    setFormats({
      block,
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      highlight,
      ul: document.queryCommandState("insertUnorderedList"),
      ol: document.queryCommandState("insertOrderedList"),
    });
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshActiveFormats);
    return () => document.removeEventListener("selectionchange", refreshActiveFormats);
  }, [refreshActiveFormats]);

  function runCommand(command: string, commandValue?: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandValue);
    syncFromDom();
    refreshActiveFormats();
  }

  function applyBlockFormat(tag: "p" | "h1" | "h2" | "h3" | "blockquote") {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    // If already in the requested heading/quote, toggle back to normal paragraph
    const nextTag = tag !== "p" && formats.block === tag ? "p" : tag;
    document.execCommand("formatBlock", false, `<${nextTag}>`);
    syncFromDom();
    refreshActiveFormats();
  }

  function toggleHighlight() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const existingMark = findAncestorTag(selection.anchorNode, el, ["mark"]);
    if (existingMark) {
      const parent = existingMark.parentNode;
      if (parent) {
        while (existingMark.firstChild) {
          parent.insertBefore(existingMark.firstChild, existingMark);
        }
        parent.removeChild(existingMark);
      }
      syncFromDom();
      refreshActiveFormats();
      return;
    }

    const range = selection.getRangeAt(0);
    if (range.collapsed) return;

    const mark = document.createElement("mark");
    try {
      range.surroundContents(mark);
    } catch {
      const fragment = range.extractContents();
      mark.appendChild(fragment);
      range.insertNode(mark);
    }
    selection.removeAllRanges();
    const afterRange = document.createRange();
    afterRange.selectNodeContents(mark);
    selection.addRange(afterRange);

    syncFromDom();
    refreshActiveFormats();
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const plain = event.clipboardData.getData("text/plain");
    if (!plain) return;
    document.execCommand("insertText", false, plain);
    syncFromDom();
  }

  const fontSize = EDITOR_FONT_SIZES[fontIdx] ?? 17;

  return (
    <div className="space-y-3">
      {/* Formatting Toolbar */}
      <div
        role="toolbar"
        aria-label="Formatação do texto"
        className="no-print sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-muted/70 px-2.5 py-2 backdrop-blur-xs"
      >
        <div className="flex flex-wrap items-center gap-1">
          {/* Block / Headings */}
          <ToolbarButton
            active={formats.block === "p"}
            onClick={() => applyBlockFormat("p")}
            title="Texto normal"
            label="Normal"
          >
            <Pilcrow className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.block === "h1"}
            onClick={() => applyBlockFormat("h1")}
            title="Título grande (para seções principais)"
            label="Título"
          >
            <Heading1 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.block === "h2"}
            onClick={() => applyBlockFormat("h2")}
            title="Subtítulo (ideal para pontos do sermão)"
            label="Subtítulo"
          >
            <Heading2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.block === "h3"}
            onClick={() => applyBlockFormat("h3")}
            title="Subtítulo menor / tópico"
          >
            <Heading3 className="h-4 w-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

          {/* Inline formatting */}
          <ToolbarButton
            active={formats.bold}
            onClick={() => runCommand("bold")}
            title="Negrito (Ctrl+B)"
          >
            <Bold className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.italic}
            onClick={() => runCommand("italic")}
            title="Itálico (Ctrl+I)"
          >
            <Italic className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.underline}
            onClick={() => runCommand("underline")}
            title="Sublinhado (Ctrl+U)"
          >
            <Underline className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.highlight}
            onClick={toggleHighlight}
            title="Destacar frase (marca-texto para o púlpito)"
          >
            <Highlighter className="h-4 w-4" />
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

          {/* Quote & Lists */}
          <ToolbarButton
            active={formats.block === "blockquote"}
            onClick={() => applyBlockFormat("blockquote")}
            title="Citação ou versículo bíblico"
          >
            <Quote className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.ul}
            onClick={() => runCommand("insertUnorderedList")}
            title="Lista com marcadores"
          >
            <List className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            active={formats.ol}
            onClick={() => runCommand("insertOrderedList")}
            title="Lista numerada"
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarButton>
        </div>

        {/* Editor Font Size Control */}
        <div
          className="flex items-center gap-0.5 rounded-xl border border-border bg-card/90 p-0.5"
          title="Tamanho da fonte no editor"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => changeFontIdx(fontIdx - 1)}
            disabled={fontIdx <= 0}
            aria-label="Diminuir fonte do editor"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {fontSize}px
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => changeFontIdx(fontIdx + 1)}
            disabled={fontIdx >= EDITOR_FONT_SIZES.length - 1}
            aria-label="Aumentar fonte do editor"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Visual Editable Canvas */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder={placeholder}
        onInput={syncFromDom}
        onKeyUp={refreshActiveFormats}
        onMouseUp={refreshActiveFormats}
        onPaste={handlePaste}
        style={{ fontSize: `${fontSize}px` }}
        className="rich-editor-content min-h-[420px] py-2"
      />
    </div>
  );
}

interface ToolbarButtonProps {
  active: boolean;
  onClick: () => void;
  title: string;
  label?: string | undefined;
  children: React.ReactNode;
}

function ToolbarButton({ active, onClick, title, label, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground shadow-2xs"
          : "text-foreground/80 hover:bg-card hover:text-foreground",
      )}
    >
      {children}
      {label && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
