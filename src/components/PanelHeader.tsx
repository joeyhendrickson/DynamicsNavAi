"use client";

import { useEffect, useRef, useState } from "react";

export interface ExportAction {
  label: string;
  onClick: () => void | Promise<void>;
}

interface Props {
  title: string;
  subtitle?: string;
  onSave?: (title: string) => void;
  /** Single export handler (Markdown). */
  onExport?: () => void;
  /** Multiple export formats shown in a dropdown. */
  exportActions?: ExportAction[];
  disabled?: boolean;
  autoFocusRename?: boolean;
  onRenameFocusHandled?: () => void;
}

export function PanelHeader({
  title,
  subtitle,
  onSave,
  onExport,
  exportActions,
  disabled,
  autoFocusRename,
  onRenameFocusHandled,
}: Props) {
  const [value, setValue] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const actions =
    exportActions ??
    (onExport ? [{ label: "Markdown", onClick: onExport }] : []);

  useEffect(() => {
    setValue(title);
  }, [title]);

  useEffect(() => {
    if (!autoFocusRename || !onSave || disabled) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
    onRenameFocusHandled?.();
  }, [autoFocusRename, onSave, disabled, onRenameFocusHandled]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  const commit = () => {
    const trimmed = value.trim();
    if (!onSave) return;
    if (!trimmed) {
      setValue(title);
      return;
    }
    if (trimmed !== title) {
      onSave(trimmed);
    }
  };

  const runExport = async (action: ExportAction) => {
    setMenuOpen(false);
    setExporting(true);
    try {
      await action.onClick();
    } finally {
      setExporting(false);
    }
  };

  const editable = Boolean(onSave) && !disabled;

  return (
    <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 gap-3">
      <div className="min-w-0 flex-1">
        {editable ? (
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
                inputRef.current?.blur();
              }
              if (e.key === "Escape") {
                setValue(title);
                inputRef.current?.blur();
              }
            }}
            placeholder="Name this session…"
            aria-label="Session name"
            className="w-full max-w-md bg-surface-2 border border-border hover:border-accent/50 focus:border-accent rounded-md px-2.5 py-1 text-sm font-semibold text-text focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        ) : (
          <h2 className="text-sm font-semibold truncate text-muted">{title}</h2>
        )}
        {subtitle && <p className="text-xs text-muted truncate mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex gap-2 shrink-0">
        {actions.length > 0 && (
          <div className="relative" ref={menuRef}>
            <button
              disabled={disabled || exporting}
              onClick={() => {
                if (actions.length === 1) {
                  void runExport(actions[0]!);
                  return;
                }
                setMenuOpen((open) => !open);
              }}
              className="rounded-md bg-surface-2 border border-border hover:border-accent hover:text-accent-hover disabled:opacity-40 transition-colors text-xs font-medium px-3 py-1.5"
            >
              {exporting ? "Exporting…" : "Export"}
            </button>
            {menuOpen && actions.length > 1 && (
              <div className="absolute right-0 top-full z-20 mt-1 min-w-[11rem] rounded-md border border-border bg-surface shadow-lg py-1">
                {actions.map((action) => (
                  <button
                    key={action.label}
                    disabled={exporting}
                    onClick={() => void runExport(action)}
                    className="block w-full px-3 py-2 text-left text-xs text-text hover:bg-surface-2 disabled:opacity-40"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
