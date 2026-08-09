import { NextRequest, NextResponse } from "next/server";
import {
  listWorkspaces,
  resolveActiveWorkspace,
  withActiveWorkspaceCookie,
} from "@/lib/workspace";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    const [workspaces, active] = await Promise.all([
      listWorkspaces(),
      resolveActiveWorkspace(request),
    ]);

    const response = NextResponse.json({ workspaces, activeWorkspace: active });
    if (!request.cookies.get("rsi_workspace")?.value) {
      withActiveWorkspaceCookie(response, active.id);
    }
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load workspaces" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" && body.name.trim()
    ? body.name.trim()
    : "New workspace";

  const { data, error } = await supabaseAdmin()
    .from("workspaces")
    .insert({
      name,
      pinecone_namespace: crypto.randomUUID(),
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? "Failed to create workspace" }, { status: 500 });
  }

  const response = NextResponse.json({ workspace: data });
  return withActiveWorkspaceCookie(response, data.id);
}
