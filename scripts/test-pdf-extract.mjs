/**
 * Smoke test for pdf-parse v1 extraction (same loader strategy as extract-pdf.ts).
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

// Minimal valid PDF with extractable text
const minimalPdf = Buffer.from(
  `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 44>>stream
BT /F1 24 Tf 100 700 Td (Hello PDF) Tj ET
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000261 00000 n 
0000000354 00000 n 
trailer<</Size 6/Root 1 0 R>>
startxref
425
%%EOF`
);

const result = await pdfParse(minimalPdf);

console.log("pdf-parse v1 extraction OK");
console.log("text length:", result.text.length);
console.log("preview:", result.text.replace(/\s+/g, " ").trim());
