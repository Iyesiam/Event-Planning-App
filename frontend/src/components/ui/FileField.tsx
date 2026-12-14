"use client";

import { useId, useState } from "react";
import type { DragEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { FileCheck2, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/format";
import { IconCircle } from "./IconCircle";

export const DOCUMENT_ACCEPT = "image/jpeg,image/png,application/pdf";
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

/** Why the file cannot be used, or null. The server checks again, by content. */
export function documentProblem(file: File): string | null {
  if (!DOCUMENT_ACCEPT.split(",").includes(file.type)) return "Use a JPG, PNG or PDF file";
  if (file.size > MAX_DOCUMENT_BYTES) return "The file is larger than 5 MB";
  return null;
}

/**
 * A pill that takes one document: click to choose or drop a file on it.
 * Shows the chosen file with a remove button.
 */
export function FileField({
  label,
  icon,
  file,
  onChange,
  hint = "JPG, PNG or PDF, up to 5 MB",
}: {
  label: string;
  icon: LucideIcon;
  file: File | null;
  onChange: (file: File | null) => void;
  hint?: string;
}) {
  const id = useId();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const take = (candidate: File | undefined) => {
    if (!candidate) return;
    const problem = documentProblem(candidate);
    setError(problem ?? "");
    onChange(problem ? null : candidate);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    take(e.dataTransfer.files[0]);
  };

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex min-h-14 items-center gap-3 rounded-full border p-1.5 pr-2 transition-colors",
          file ? "border-success/30 bg-success-soft" : "border-dashed border-faint bg-surface hover:border-ink",
          dragging && "border-ink bg-subtle",
          error && "border-danger",
        )}
      >
        <IconCircle icon={file ? FileCheck2 : icon} size="xl" tone={file ? "success" : "subtle"} />
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
          <span className="block truncate text-sm font-semibold text-ink">{file ? file.name : "Choose a file or drop it here"}</span>
          <span className="block text-xs text-muted">{file ? formatBytes(file.size) : hint}</span>
          {/* Covers the whole pill so any click opens the picker */}
          <span className="absolute inset-0 rounded-full" aria-hidden />
        </label>
        <input
          id={id}
          type="file"
          accept={DOCUMENT_ACCEPT}
          className="peer sr-only"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {file ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Remove ${label}`}
            className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-2 hover:bg-line"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : (
          <span className="relative hidden shrink-0 items-center gap-1.5 rounded-full bg-subtle py-1 pr-3 pl-1 text-xs font-semibold text-ink-2 sm:flex" aria-hidden>
            <IconCircle icon={Upload} size="sm" tone="surface" />
            Upload
          </span>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
