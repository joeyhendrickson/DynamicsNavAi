/**
 * PDF text extraction for server-side vectorization.
 * Uses pdf-parse v1 (CommonJS) — avoids pdfjs-dist v4 DOMMatrix requirements in Node.
 */
import { createRequire } from "node:module";

type PdfParseFn = (data: Buffer) => Promise<{ text: string }>;

let pdfParseFn: PdfParseFn | null = null;

function getPdfParse(): PdfParseFn {
  if (!pdfParseFn) {
    const require = createRequire(import.meta.url);
    const mod = require("pdf-parse") as PdfParseFn | { default: PdfParseFn };
    const fn = typeof mod === "function" ? mod : mod.default;
    if (typeof fn !== "function") {
      throw new Error("pdf-parse did not export a parser function");
    }
    pdfParseFn = fn;
  }
  return pdfParseFn;
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfParse = getPdfParse();
  const result = await pdfParse(buffer);
  return result.text ?? "";
}
