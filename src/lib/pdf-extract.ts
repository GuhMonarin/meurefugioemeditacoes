import { createClientOnlyFn } from "@tanstack/react-start";

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
}

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
}

const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 40;

/**
 * Extracts text from a PDF file entirely in the browser, preserving table rows
 * by grouping items with similar vertical coordinates (`y`) and sorting by `x`.
 */
export const extractTextFromPdfFile = createClientOnlyFn(
  async (file: File): Promise<PdfExtractionResult> => {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error("O arquivo PDF excede 15 MB. Tente um arquivo menor.");
    }

    const [pdfjsLib, workerModule] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);

    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;

    const pagesToRead = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= pagesToRead; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const rows: { y: number; cells: { x: number; text: string }[] }[] = [];

      for (const rawItem of content.items) {
        const item = rawItem as PdfTextItemLike;
        const text = (item.str ?? "").trim();
        if (!text) continue;
        const transform = item.transform;
        const x = typeof transform?.[4] === "number" ? transform[4] : 0;
        const y = typeof transform?.[5] === "number" ? transform[5] : 0;

        const existingRow = rows.find((row) => Math.abs(row.y - y) <= 4.5);
        if (existingRow) {
          existingRow.cells.push({ x, text });
        } else {
          rows.push({ y, cells: [{ x, text }] });
        }
      }

      // PDF coordinates grow bottom-to-top, so sort descending by y, then ascending by x
      rows.sort((a, b) => b.y - a.y);
      const reconstructedLines = rows.map((row) => {
        row.cells.sort((a, b) => a.x - b.x);
        return row.cells.map((cell) => cell.text).join("  ");
      });

      pageTexts.push(reconstructedLines.join("\n"));
    }

    const combined = pageTexts.join("\n\n").trim();
    if (!combined) {
      throw new Error(
        "Não encontramos texto selecionável neste PDF (ele pode ser uma imagem escaneada). Você pode colar o texto manualmente abaixo.",
      );
    }

    return {
      text: combined,
      pageCount: pdf.numPages,
    };
  },
);
