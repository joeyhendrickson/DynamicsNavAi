import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "./supabase";
import type { WorkspaceRow } from "./types";

export const WORKSPACE_COOKIE_NAME = "rsi_workspace";

export function workspaceCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  };
}

export async function ensureDefaultWorkspace(): Promise<WorkspaceRow> {
  const db = supabaseAdmin();
  const { data: existing } = await db
    .from("workspaces")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1);

  if (existing?.[0]) {
    return existing[0];
  }

  const { data, error } = await db
    .from("workspaces")
    .insert({ name: "Default", pinecone_namespace: "" })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create default workspace");
  }
  return data;
}

export async function listWorkspaces(): Promise<WorkspaceRow[]> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("workspaces")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  if (!data?.length) {
    const fallback = await ensureDefaultWorkspace();
    return [fallback];
  }

  return data;
}

export async function getWorkspaceById(id: string): Promise<WorkspaceRow | null> {
  const { data, error } = await supabaseAdmin()
    .from("workspaces")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function resolveActiveWorkspace(
  request?: NextRequest
): Promise<WorkspaceRow> {
  const cookieStore = request ? request.cookies : await cookies();
  const cookieId = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;

  if (cookieId) {
    const workspace = await getWorkspaceById(cookieId);
    if (workspace) {
      return workspace;
    }
  }

  const workspaces = await listWorkspaces();
  return workspaces[0];
}

export function withActiveWorkspaceCookie(
  response: NextResponse,
  workspaceId: string
): NextResponse {
  response.cookies.set(WORKSPACE_COOKIE_NAME, workspaceId, workspaceCookieOptions());
  return response;
}

export function gcsPathForWorkspace(workspaceId: string, filename: string): string {
  const timestamp = Date.now();
  return `workspaces/${workspaceId}/uploads/${timestamp}-${filename}`;
}
