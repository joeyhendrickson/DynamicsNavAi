import { NextRequest, NextResponse } from "next/server";
import { getWorkspaceById, withActiveWorkspaceCookie } from "@/lib/workspace";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const workspaceId = body.workspaceId as string | undefined;

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const response = NextResponse.json({ workspace });
  return withActiveWorkspaceCookie(response, workspace.id);
}
