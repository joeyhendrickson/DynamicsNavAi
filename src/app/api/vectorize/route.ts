import { NextRequest, NextResponse } from "next/server";
import { vectorizeFile } from "@/lib/vectorize";
import { resolveActiveWorkspace } from "@/lib/workspace";
import { supabaseAdmin } from "@/lib/supabase";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const { fileId } = await request.json();
  if (!fileId) {
    return NextResponse.json({ error: "fileId is required" }, { status: 400 });
  }

  const workspace = await resolveActiveWorkspace(request);
  const { data: file } = await supabaseAdmin()
    .from("uploaded_files")
    .select("id")
    .eq("id", fileId)
    .eq("workspace_id", workspace.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const result = await vectorizeFile(fileId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }
  return NextResponse.json({ file: result.file });
}
