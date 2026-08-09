/**
 * PDF text extraction for server-side vectorization.
 * Uses pdf-parse v1 — Node-friendly API without pdfjs-dist DOMMatrix requirements.
 */
type PdfParseFn = (data: Buffer) => Promise<{ text: string }>;

let pdfParsePromise: Promise<PdfParseFn> | null = null;

async function loadPdfParse(): Promise<PdfParseFn> {
  if (!pdfParsePromise) {
    pdfParsePromise = import("pdf-parse").then((mod) => {
      const fn = (mod as { default?: PdfParseFn }).default ?? (mod as unknown as PdfParseFn);
      if (typeof fn !== "function") {
        throw new Error("pdf-parse did not export a parser function");
      }
      return fn;
    });
  }
  return pdfParsePromise;
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfParse = await loadPdfParse();
  const result = await pdfParse(buffer);
  return result.text ?? "";
}
