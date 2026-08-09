"use client";

import { useCallback, useEffect, useState } from "react";
import type { WorkspaceRow } from "@/lib/types";

export function useWorkspace() {
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renameWorkspaceId, setRenameWorkspaceId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/workspaces");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to load workspaces");
        return;
      }
      setWorkspaces(data.workspaces ?? []);
      setActiveWorkspace(data.activeWorkspace ?? null);
    } catch {
      setError("Failed to load workspaces");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createWorkspace = useCallback(async () => {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "New workspace" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.workspace) {
      setError(data.error ?? "Failed to create workspace");
      return undefined;
    }
    setWorkspaces((prev) => [data.workspace, ...prev]);
    setActiveWorkspace(data.workspace);
    setRenameWorkspaceId(data.workspace.id);
    return data.workspace as WorkspaceRow;
  }, []);

  const switchWorkspace = useCallback(async (workspaceId: string) => {
    const res = await fetch("/api/workspaces/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.workspace) {
      setError(data.error ?? "Failed to switch workspace");
      return;
    }
    setActiveWorkspace(data.workspace);
  }, []);

  const renameWorkspace = useCallback(async (workspaceId: string, name: string) => {
    const res = await fetch(`/api/workspaces/${workspaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.workspace) {
      setError(data.error ?? "Failed to rename workspace");
      return;
    }
    setWorkspaces((prev) =>
      prev.map((w) => (w.id === data.workspace.id ? data.workspace : w))
    );
    setActiveWorkspace((prev) =>
      prev?.id === data.workspace.id ? data.workspace : prev
    );
  }, []);

  const deleteWorkspace = useCallback(
    async (workspaceId: string) => {
      const res = await fetch(`/api/workspaces/${workspaceId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to delete workspace");
        return;
      }
      setWorkspaces((prev) => prev.filter((w) => w.id !== workspaceId));
      if (data.activeWorkspace) {
        setActiveWorkspace(data.activeWorkspace);
      } else {
        await refresh();
      }
    },
    [refresh]
  );

  return {
    workspaces,
    activeWorkspace,
    loading,
    error,
    renameWorkspaceId,
    setRenameWorkspaceId,
    refresh,
    createWorkspace,
    switchWorkspace,
    renameWorkspace,
    deleteWorkspace,
  };
}
