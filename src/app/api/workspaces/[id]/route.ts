import { NextRequest, NextResponse } from "next/server";
import { getWorkspaceById, withActiveWorkspaceCookie } from "@/lib/workspace";
import { supabaseAdmin } from "@/lib/supabase";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin()
    .from("workspaces")
    .update({ name: body.name.trim(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ workspace: data });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { count, error: countError } = await db
    .from("workspaces")
    .select("*", { count: "exact", head: true });

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }
  if ((count ?? 0) <= 1) {
    return NextResponse.json({ error: "Cannot delete the last workspace" }, { status: 400 });
  }

  const { error } = await db.from("workspaces").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const activeCookie = request.cookies.get("rsi_workspace")?.value;
  if (activeCookie === id) {
    const { data: fallback } = await db
      .from("workspaces")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    const response = NextResponse.json({ ok: true, activeWorkspace: fallback ?? null });
    if (fallback) {
      return withActiveWorkspaceCookie(response, fallback.id);
    }
    return response;
  }

  return NextResponse.json({ ok: true });
}
