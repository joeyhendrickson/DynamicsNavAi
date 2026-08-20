import { embedChunksInBatches } from "./embed-batch";
import { isSpreadsheetFile } from "./extract-text";
import { downloadFileFromGcs } from "./gcs";
import { extractText } from "./extract-text";
import { chunkFileText, enrichChunkForEmbedding, parseSectionLabel } from "./chunk";
import { ingestBcSpreadsheet } from "./parse-bc-spreadsheet";
import { getPineconeIndex, type KnowledgeChunkMetadata } from "./pinecone";
import { supabaseAdmin } from "./supabase";
import type { UploadedFileRow } from "./types";

export interface VectorizeResult {
  ok: boolean;
  file?: UploadedFileRow;
  error?: string;
}

/**
 * Runs the full GCS -> extract -> chunk -> embed -> Pinecone pipeline for a
 * single tracked file, updating its status in Supabase along the way.
 * Shared by the manual "Vectorize" button and the bucket sync action.
 */
export async function vectorizeFile(fileId: string): Promise<VectorizeResult> {
  const db = supabaseAdmin();

  const { data: fileRow, error: fetchError } = await db
    .from("uploaded_files")
    .select("*")
    .eq("id", fileId)
    .single();

  if (fetchError || !fileRow) {
    return { ok: false, error: "File not found" };
  }

  const { data: workspace } = await db
    .from("workspaces")
    .select("pinecone_namespace")
    .eq("id", fileRow.workspace_id)
    .single();

  const namespace = workspace?.pinecone_namespace ?? "";

  try {
    await db.from("uploaded_files").update({ status: "chunking" }).eq("id", fileId);

    const buffer = await downloadFileFromGcs(fileRow.gcs_path);

    if (isSpreadsheetFile(fileRow.filename, fileRow.mime_type ?? undefined)) {
      const bcResult = await ingestBcSpreadsheet(
        buffer,
        fileRow.filename,
        fileId,
        db
      );
      if (bcResult) {
        console.info(
          `[vectorize] BC structured ingest for ${fileRow.filename}:`,
          bcResult
        );
      }
    }

    const text = await extractText(buffer, fileRow.filename, fileRow.mime_type ?? undefined);
    const chunks = chunkFileText(
      text,
      fileRow.filename,
      fileRow.mime_type ?? undefined
    );

    if (chunks.length === 0) {
      throw new Error("No extractable text found in file");
    }

    await db.from("uploaded_files").update({ status: "embedding" }).eq("id", fileId);

    const embedInputs = chunks.map((chunk) =>
      enrichChunkForEmbedding(chunk, fileRow.filename)
    );
    const embeddings = await embedChunksInBatches(embedInputs);

    const vectors = chunks.map((chunk, i) => {
      const sectionLabel = parseSectionLabel(chunk);
      return {
        id: `${fileId}-${i}`,
        values: embeddings[i],
        metadata: {
          text: chunk,
          filename: fileRow.filename,
          fileId,
          chunkIndex: i,
          ...(sectionLabel ? { sectionLabel } : {}),
        } satisfies KnowledgeChunkMetadata,
      };
    });

    const index = getPineconeIndex(namespace || undefined);
    try {
      await index.deleteMany({ filter: { fileId: { $eq: fileId } } });
    } catch {
      // Older vectors may use different IDs; upsert still refreshes current chunks.
    }

    const batchSize = 100;
    for (let i = 0; i < vectors.length; i += batchSize) {
      await index.upsert({ records: vectors.slice(i, i + batchSize) });
    }

    const { data: updated } = await db
      .from("uploaded_files")
      .update({
        status: "vectorized",
        chunk_count: chunks.length,
        pinecone_namespace: namespace,
        vectorized_at: new Date().toISOString(),
      })
      .eq("id", fileId)
      .select("*")
      .single();

    return { ok: true, file: updated ?? undefined };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Vectorization failed";
    await db
      .from("uploaded_files")
      .update({ status: "error", error_message: message })
      .eq("id", fileId);
    return { ok: false, error: message };
  }
}
