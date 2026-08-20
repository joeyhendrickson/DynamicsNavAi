import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  buildSessionPdfBuffer,
  buildSessionPdfFilename,
  type SessionPdfScope,
} from "@/lib/session-pdf";
import { resolveActiveWorkspace } from "@/lib/workspace";

const SCOPES = new Set<SessionPdfScope>(["chat", "evidence", "full"]);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scopeParam = request.nextUrl.searchParams.get("scope") ?? "full";
  const scope = SCOPES.has(scopeParam as SessionPdfScope)
    ? (scopeParam as SessionPdfScope)
    : "full";

  const workspace = await resolveActiveWorkspace(request);
  const db = supabaseAdmin();

  const [
    { data: session, error: sessionError },
    { data: messages, error: messagesError },
    { data: questions, error: questionsError },
    { data: liveTranscripts, error: transcriptsError },
  ] = await Promise.all([
    db.from("chat_sessions").select("*").eq("id", id).eq("workspace_id", workspace.id).single(),
    db
      .from("chat_messages")
      .select("*")
      .eq("session_id", id)
      .order("created_at", { ascending: true }),
    db
      .from("generated_questions")
      .select("*")
      .eq("session_id", id)
      .order("created_at", { ascending: true }),
    db
      .from("persona_live_transcripts")
      .select("*")
      .eq("session_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (sessionError || !session) {
    return NextResponse.json({ error: sessionError?.message ?? "Session not found" }, { status: 404 });
  }
  if (messagesError || questionsError || transcriptsError) {
    return NextResponse.json(
      {
        error:
          messagesError?.message ??
          questionsError?.message ??
          transcriptsError?.message ??
          "Failed to load session",
      },
      { status: 500 }
    );
  }

  const pdf = await buildSessionPdfBuffer(session, messages ?? [], scope, {
    questions: questions ?? [],
    liveTranscripts: liveTranscripts ?? [],
  });

  const filename = buildSessionPdfFilename(session.title, scope);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
