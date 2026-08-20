"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { WorkspaceRow } from "@/lib/types";

interface Props {
  workspaces: WorkspaceRow[];
  activeWorkspace: WorkspaceRow | null;
  loading: boolean;
  onSwitch: (id: string) => void;
  onCreate: () => void;
  onRename?: (id: string, name: string) => void;
  onDelete?: (id: string) => void;
  renameWorkspaceId?: string | null;
  onRenameFocusHandled?: () => void;
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
  loading,
  onSwitch,
  onCreate,
  onRename,
  onDelete,
  renameWorkspaceId,
  onRenameFocusHandled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!renameWorkspaceId || !onRename) return;
    const workspace = workspaces.find((w) => w.id === renameWorkspaceId);
    if (!workspace) return;
    setOpen(true);
    setEditingId(renameWorkspaceId);
    setEditValue(workspace.name || "New workspace");
    onRenameFocusHandled?.();
  }, [renameWorkspaceId, workspaces, onRename, onRenameFocusHandled]);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    function handleClickOutside(e: globalThis.MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingId(null);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  const commitRename = (workspaceId: string, fallbackName: string) => {
    const trimmed = editValue.trim();
    setEditingId(null);
    if (!onRename) return;
    if (trimmed && trimmed !== fallbackName) {
      onRename(workspaceId, trimmed);
    }
  };

  const startEdit = (workspace: WorkspaceRow, e: MouseEvent) => {
    e.stopPropagation();
    if (!onRename) return;
    setEditingId(workspace.id);
    setEditValue(workspace.name || "New workspace");
  };

  const handleDelete = (workspace: WorkspaceRow, e: MouseEvent) => {
    e.stopPropagation();
    if (!onDelete) return;
    const label = workspace.name || "Untitled workspace";
    if (!window.confirm(`Delete workspace "${label}"? All sessions and files in it will be removed.`)) {
      return;
    }
    onDelete(workspace.id);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text transition-colors hover:border-accent"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="text-muted">Workspace</span>
        <span className="max-w-[140px] truncate">
          {loading ? "Loading…" : activeWorkspace?.name ?? "Select"}
        </span>
        <span className="text-muted">▾</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-lg border border-border bg-surface shadow-lg">
          <div className="border-b border-border p-2">
            <button
              type="button"
              onClick={() => {
                onCreate();
                setOpen(true);
              }}
              className="w-full rounded-md bg-accent px-3 py-2 text-xs font-medium text-bg transition-colors hover:bg-accent-hover"
            >
              + New workspace
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto p-1" role="listbox">
            {workspaces.map((workspace) => (
              <div key={workspace.id} className="group relative flex items-center gap-0.5">
                {editingId === workspace.id ? (
                  <input
                    ref={inputRef}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => commitRename(workspace.id, workspace.name)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRename(workspace.id, workspace.name);
                      }
                      if (e.key === "Escape") {
                        setEditingId(null);
                        setEditValue(workspace.name);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full rounded-md px-2 py-2 text-sm bg-surface-2 border border-accent text-text focus:outline-none focus:ring-2 focus:ring-accent/30"
                    aria-label="Rename workspace"
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      role="option"
                      aria-selected={workspace.id === activeWorkspace?.id}
                      onClick={() => {
                        onSwitch(workspace.id);
                        setOpen(false);
                      }}
                      onDoubleClick={(e) => startEdit(workspace, e)}
                      className={`min-w-0 flex-1 text-left rounded-md px-2 py-2 text-sm truncate transition-colors ${
                        workspace.id === activeWorkspace?.id
                          ? "bg-accent-soft text-accent-hover"
                          : "text-muted hover:bg-surface-2 hover:text-text"
                      }`}
                      title={onRename ? `${workspace.name} — double-click to rename` : workspace.name}
                    >
                      {workspace.name || "Untitled workspace"}
                    </button>
                    {onDelete && workspaces.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => handleDelete(workspace, e)}
                        className="shrink-0 rounded-md p-1.5 text-muted opacity-0 transition-opacity hover:bg-danger/10 hover:text-danger group-hover:opacity-100 focus:opacity-100"
                        aria-label={`Delete ${workspace.name}`}
                        title="Delete workspace"
                      >
                        ✕
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
          {onRename && (
            <p className="border-t border-border px-3 py-2 text-[10px] text-muted leading-snug">
              Double-click a workspace to rename.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
