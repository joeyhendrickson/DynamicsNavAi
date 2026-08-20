import PDFDocument from "pdfkit";
import type {
  ChatMessageRow,
  ChatSessionRow,
  GeneratedQuestionRow,
  PersonaLiveTranscriptRow,
} from "@/lib/types";
import type { RagTurnMetadata } from "@/lib/rag-confidence";

export type SessionPdfScope = "chat" | "evidence" | "full";

const PAGE_MARGIN = 50;
const CONTENT_WIDTH = 512;

function roleLabel(role: ChatMessageRow["role"]): string {
  if (role === "user") return "You";
  if (role === "assistant") return "Advisor";
  return "System";
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString();
}

function safeFilename(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "session";
}

function renderPdf(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: PAGE_MARGIN, size: "LETTER" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    build(doc);
    doc.end();
  });
}

function writeHeading(doc: PDFKit.PDFDocument, text: string, size = 16) {
  doc.moveDown(0.5);
  doc.font("Helvetica-Bold").fontSize(size).fillColor("#111111").text(text, {
    width: CONTENT_WIDTH,
  });
  doc.moveDown(0.25);
}

function writeSubheading(doc: PDFKit.PDFDocument, text: string) {
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#333333").text(text, {
    width: CONTENT_WIDTH,
  });
  doc.moveDown(0.15);
}

function writeBody(doc: PDFKit.PDFDocument, text: string) {
  doc.font("Helvetica").fontSize(10).fillColor("#222222").text(text, {
    width: CONTENT_WIDTH,
    lineGap: 2,
  });
  doc.moveDown(0.35);
}

function writeMeta(doc: PDFKit.PDFDocument, text: string) {
  doc.font("Helvetica-Oblique").fontSize(9).fillColor("#666666").text(text, {
    width: CONTENT_WIDTH,
  });
  doc.moveDown(0.2);
}

function writeEvidenceTurn(
  doc: PDFKit.PDFDocument,
  turnIndex: number,
  metadata: RagTurnMetadata,
  assistantPreview?: string
) {
  writeSubheading(
    doc,
    `Turn ${turnIndex} — ${metadata.confidence.label} (${metadata.confidence.score}%)`
  );
  writeMeta(
    doc,
    `${metadata.confidence.matchCount} source(s) · grounding ${metadata.confidence.groundingScore}/100 · vector best ${(metadata.confidence.topScore * 100).toFixed(1)}%`
  );
  writeBody(doc, metadata.confidence.summary);

  if (assistantPreview) {
    writeSubheading(doc, "Advisor response");
    writeBody(doc, assistantPreview);
  }

  writeSubheading(doc, "Evidential logic");
  writeBody(doc, metadata.logic);

  writeSubheading(doc, "Retrieved passages");
  if (metadata.evidence.length === 0) {
    writeBody(doc, `No passages were retrieved for: "${metadata.query}"`);
    return;
  }

  for (const chunk of metadata.evidence) {
    writeMeta(
      doc,
      `#${chunk.rank} — ${chunk.filename} (${(chunk.score * 100).toFixed(1)}% match)`
    );
    writeBody(doc, chunk.text);
  }
}

function writeChatMessages(doc: PDFKit.PDFDocument, messages: ChatMessageRow[]) {
  writeHeading(doc, "Conversation", 14);
  for (const message of messages) {
    writeSubheading(doc, `${roleLabel(message.role)} — ${formatTimestamp(message.created_at)}`);
    writeBody(doc, message.content);
  }
}

function writeEvidenceSection(doc: PDFKit.PDFDocument, messages: ChatMessageRow[]) {
  const evidenceTurns = messages.filter(
    (message): message is ChatMessageRow & { rag_metadata: RagTurnMetadata } =>
      message.role === "assistant" &&
      message.rag_metadata != null &&
      typeof message.rag_metadata === "object"
  );

  writeHeading(doc, "Evidence & Logic", 14);

  if (evidenceTurns.length === 0) {
    writeBody(
      doc,
      "No evidence and logic records are saved for this session yet. Send messages in Chat to generate retrieval metadata."
    );
    return;
  }

  evidenceTurns.forEach((message, turnNumber) => {
    writeEvidenceTurn(doc, turnNumber + 1, message.rag_metadata, message.content);
  });
}

function writePersonaExtras(
  doc: PDFKit.PDFDocument,
  questions: GeneratedQuestionRow[],
  liveTranscripts: PersonaLiveTranscriptRow[]
) {
  if (liveTranscripts.length > 0) {
    writeHeading(doc, "Life Transcript", 14);
    for (const transcript of liveTranscripts) {
      writeSubheading(doc, formatTimestamp(transcript.created_at));
      writeBody(doc, transcript.content);
    }
  }

  if (questions.length > 0) {
    writeHeading(doc, "Generated Questions", 14);
    questions.forEach((question, index) => {
      writeSubheading(doc, `Batch ${index + 1} — ${formatTimestamp(question.created_at)}`);
      writeBody(doc, question.content);
    });
  }
}

export function buildSessionPdfFilename(title: string, scope: SessionPdfScope): string {
  const suffix =
    scope === "chat" ? "chat" : scope === "evidence" ? "evidence-logic" : "full-session";
  return `${safeFilename(title)}-${suffix}-${Date.now()}.pdf`;
}

export async function buildSessionPdfBuffer(
  session: ChatSessionRow,
  messages: ChatMessageRow[],
  scope: SessionPdfScope,
  extras?: {
    questions?: GeneratedQuestionRow[];
    liveTranscripts?: PersonaLiveTranscriptRow[];
  }
): Promise<Buffer> {
  const questions = extras?.questions ?? [];
  const liveTranscripts = extras?.liveTranscripts ?? [];

  return renderPdf((doc) => {
    writeHeading(doc, session.title);
    writeMeta(
      doc,
      session.tab === "advisor"
        ? "Sudden Impact Labs Advisor — Business Central process guidance"
        : "Persona Interview Copilot"
    );
    writeMeta(doc, `Exported ${formatTimestamp(new Date().toISOString())}`);

    if (session.tab === "persona") {
      if (scope === "evidence") {
        writeBody(doc, "Evidence & Logic export is only available for Advisor sessions.");
        return;
      }
      if (scope === "full") {
        writePersonaExtras(doc, questions, liveTranscripts);
        writeChatMessages(doc, messages);
        return;
      }
      writeChatMessages(doc, messages);
      return;
    }

    if (scope === "chat") {
      writeChatMessages(doc, messages);
      return;
    }

    if (scope === "evidence") {
      writeEvidenceSection(doc, messages);
      return;
    }

    writeChatMessages(doc, messages);
    writeEvidenceSection(doc, messages);
  });
}
