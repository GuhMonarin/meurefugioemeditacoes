import { Fragment, type ReactNode } from "react";
import { parseRichBlocks, type InlineToken } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

function renderInlineTokens(tokens: InlineToken[], markClassName: string): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${token.type}-${idx}`;
    switch (token.type) {
      case "text":
        return <Fragment key={key}>{token.text}</Fragment>;
      case "bold":
        return (
          <strong key={key} className="font-bold">
            {renderInlineTokens(token.children, markClassName)}
          </strong>
        );
      case "italic":
        return (
          <em key={key} className="italic">
            {renderInlineTokens(token.children, markClassName)}
          </em>
        );
      case "underline":
        return (
          <u key={key} className="underline decoration-current/60 underline-offset-4">
            {renderInlineTokens(token.children, markClassName)}
          </u>
        );
      case "highlight":
        return (
          <mark key={key} className={markClassName}>
            {renderInlineTokens(token.children, markClassName)}
          </mark>
        );
    }
  });
}

interface RichTextViewProps {
  content: string;
  inferPlainHeadings?: boolean | undefined;
  baseFontSize?: number | undefined;
  headingClassName?: string | undefined;
  quoteClassName?: string | undefined;
  markClassName?: string | undefined;
  className?: string | undefined;
}

export function RichTextView({
  content,
  inferPlainHeadings = false,
  baseFontSize,
  headingClassName = "text-primary border-primary/35",
  quoteClassName = "border-gold/60 bg-muted/40 text-foreground/90",
  markClassName = "rounded px-1 py-0.5 bg-amber-200/75 text-inherit dark:bg-amber-500/30",
  className,
}: RichTextViewProps) {
  const blocks = parseRichBlocks(content, inferPlainHeadings);

  if (blocks.length === 0) return null;

  return (
    <div
      className={cn("space-y-4 font-serif", className)}
      style={baseFontSize ? { fontSize: `${baseFontSize}px`, lineHeight: 1.72 } : undefined}
    >
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;

        if (block.type === "h1") {
          return (
            <h1
              key={key}
              className={cn(
                "pulpit-print-heading mt-8 font-serif font-bold tracking-tight first:mt-0",
                headingClassName,
              )}
              style={
                baseFontSize ? { fontSize: `${Math.round(baseFontSize * 1.32)}px` } : undefined
              }
            >
              {renderInlineTokens(block.children, markClassName)}
            </h1>
          );
        }

        if (block.type === "h2") {
          return (
            <h2
              key={key}
              className={cn(
                "pulpit-print-heading mt-7 border-l-4 pl-3.5 font-sans font-semibold tracking-tight first:mt-0",
                headingClassName,
              )}
              style={
                baseFontSize ? { fontSize: `${Math.round(baseFontSize * 1.12)}px` } : undefined
              }
            >
              {renderInlineTokens(block.children, markClassName)}
            </h2>
          );
        }

        if (block.type === "h3") {
          return (
            <h3
              key={key}
              className={cn(
                "pulpit-print-heading mt-5 font-sans font-semibold tracking-tight first:mt-0",
                headingClassName,
              )}
              style={
                baseFontSize ? { fontSize: `${Math.round(baseFontSize * 1.02)}px` } : undefined
              }
            >
              {renderInlineTokens(block.children, markClassName)}
            </h3>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={key}
              className={cn("my-4 rounded-r-xl border-l-4 px-4 py-3 italic", quoteClassName)}
            >
              {renderInlineTokens(block.children, markClassName)}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={key} className="list-disc space-y-1.5 pl-6">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineTokens(item, markClassName)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={key} className="list-decimal space-y-1.5 pl-6">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineTokens(item, markClassName)}</li>
              ))}
            </ol>
          );
        }

        return <p key={key}>{renderInlineTokens(block.children, markClassName)}</p>;
      })}
    </div>
  );
}
