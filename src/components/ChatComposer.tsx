"use client";

import { useRef, useState, KeyboardEvent } from "react";
import type { PreparedChatImage } from "@/lib/client-image";

interface Props {
  onSend: (text: string, images?: PreparedChatImage[]) => void | Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  secondaryAction?: { label: string; onClick: (text: string) => void; disabled?: boolean };
  allowImages?: boolean;
  onPrepareImage?: (file: File) => Promise<PreparedChatImage>;
  onRevokeImagePreview?: (image: PreparedChatImage) => void;
}

export function ChatComposer({
  onSend,
  disabled,
  placeholder,
  secondaryAction,
  allowImages,
  onPrepareImage,
  onRevokeImagePreview,
}: Props) {
  const [text, setText] = useState("");
  const [images, setImages] = useState<PreparedChatImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [preparingImage, setPreparingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSend = Boolean(text.trim() || images.length > 0);

  const submit = async () => {
    if (!canSend || disabled) return;
    const payload = images;
    await onSend(text, payload.length > 0 ? payload : undefined);
    setText("");
    for (const img of payload) {
      onRevokeImagePreview?.(img);
    }
    setImages([]);
    setImageError(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length || !onPrepareImage) return;
    setImageError(null);
    setPreparingImage(true);
    try {
      const next: PreparedChatImage[] = [];
      for (const file of Array.from(files)) {
        if (images.length + next.length >= 3) break;
        next.push(await onPrepareImage(file));
      }
      setImages((prev) => [...prev, ...next].slice(0, 3));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Could not attach image");
    } finally {
      setPreparingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const removed = prev[index];
      if (removed) onRevokeImagePreview?.(removed);
      return prev.filter((_, i) => i !== index);
    });
  };

  return (
    <div className="border-t border-border bg-surface p-3">
      {allowImages && images.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {images.map((img, index) => (
            <div key={img.previewUrl} className="relative group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.previewUrl}
                alt={img.name}
                className="h-16 w-16 object-cover rounded-md border border-border"
              />
              <button
                type="button"
                onClick={() => removeImage(index)}
                className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-surface border border-border text-[10px] text-muted hover:text-text"
                aria-label="Remove image"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      {imageError && <p className="text-xs text-danger mb-2">{imageError}</p>}
      <div className="flex gap-2 items-end">
        {allowImages && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <button
              type="button"
              disabled={disabled || preparingImage || images.length >= 3}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-border hover:border-accent text-muted hover:text-text disabled:opacity-40 transition-colors text-sm px-3 py-2 shrink-0"
              title="Attach photo (screenshot, error, BC screen)"
            >
              {preparingImage ? "…" : "📷"}
            </button>
          </>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? "Ask the advisor…"}
          rows={2}
          disabled={disabled}
          className="flex-1 resize-none rounded-lg bg-surface-2 border border-border px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
        />
        <div className="flex flex-col gap-2">
          <button
            onClick={() => void submit()}
            disabled={disabled || !canSend || preparingImage}
            className="rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm font-medium px-4 py-2 text-bg whitespace-nowrap"
          >
            Send
          </button>
          {secondaryAction && (
            <button
              onClick={() => secondaryAction.onClick(text)}
              disabled={secondaryAction.disabled || disabled}
              className="rounded-lg border border-accent text-accent-hover hover:bg-accent-soft disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium px-4 py-2 whitespace-nowrap"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted mt-1.5">
        Enter to send · Shift+Enter for new line
        {allowImages ? " · 📷 attach up to 3 photos for contextual interpretation" : ""}
      </p>
    </div>
  );
}
