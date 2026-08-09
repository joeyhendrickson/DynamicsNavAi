import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { resolveActiveWorkspace } from "@/lib/workspace";

export async function GET(request: NextRequest) {
  const workspace = await resolveActiveWorkspace(request);

  const { data, error } = await supabaseAdmin()
    .from("uploaded_files")
    .select("*")
    .eq("workspace_id", workspace.id)
    .order("uploaded_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ files: data });
}
