"use client";

import { useRef, useState } from "react";
import type { DragEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, CloudUpload, FileImage, FileSpreadsheet, FileText, FileType2, Paperclip, Presentation, RotateCcw, Scale, TriangleAlert, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";
import { ACCEPT, MAX_FILES, MAX_MB, formatSize } from "@/lib/uploads";
import type { Attachments, UploadItem } from "./useAttachments";

/** The icon and tint of a file, by its name. */
export function fileLook(name: string): { icon: LucideIcon; tint: string } {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return { icon: FileImage, tint: "text-brand-strong bg-brand-soft" };
  if (ext === "pdf") return { icon: FileType2, tint: "text-danger bg-danger-soft" };
  if (["xls", "xlsx", "csv"].includes(ext)) return { icon: FileSpreadsheet, tint: "text-success bg-success-soft" };
  if (["ppt", "pptx"].includes(ext)) return { icon: Presentation, tint: "text-warning bg-warning-soft" };
  return { icon: FileText, tint: "text-ink-2 bg-subtle" };
}

/** A ring that fills as the file goes up. */
function ProgressRing({ value }: { value: number }) {
  const r = 21;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden>
      <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-line" />
      <circle
        cx="24"
        cy="24"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        className="text-brand transition-[stroke-dashoffset] duration-200"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0.04, value))}
      />
    </svg>
  );
}

function FileCard({ item, onRemove, onRetry }: { item: UploadItem; onRemove: () => void; onRetry: () => void }) {
  const look = fileLook(item.file.name);
  const Icon = look.icon;
  const failed = item.state === "error";
  return (
    <li
      className={cn(
        "hd-file-in group relative flex items-center gap-3 rounded-[18px] border bg-surface p-2.5 pr-3 shadow-card transition-colors",
        failed ? "border-danger/40" : "border-line",
      )}
    >
      <span className="relative flex size-12 shrink-0 items-center justify-center">
        {item.preview && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.preview} alt="" className={cn("size-10 rounded-full object-cover", item.state === "uploading" && "opacity-60")} />
        ) : (
          <span className={cn("flex size-10 items-center justify-center rounded-full", failed ? "bg-danger-soft text-danger" : look.tint)}>
            {failed ? <TriangleAlert className="size-[18px]" /> : <Icon className="size-[18px]" />}
          </span>
        )}
        {item.state === "uploading" && <ProgressRing value={item.progress} />}
        {item.state === "done" && (
          <span className="absolute -right-0.5 -bottom-0.5 flex size-5 animate-pop items-center justify-center rounded-full bg-success text-white ring-2 ring-surface">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink" title={item.file.name}>
          {item.file.name}
        </span>
        <span className={cn("block truncate text-xs", failed ? "text-danger" : "text-muted")}>
          {failed ? item.error : item.state === "uploading" ? `Uploading… ${Math.round(item.progress * 100)}%` : formatSize(item.file.size)}
        </span>
      </span>
      {failed && !/type|Larger|empty|At most/.test(item.error ?? "") && (
        <button type="button" onClick={onRetry} aria-label={`Try ${item.file.name} again`} className="rounded-full transition-transform active:scale-90">
          <IconCircle icon={RotateCcw} size="md" tone="subtle" />
        </button>
      )}
      <button type="button" onClick={onRemove} aria-label={`Remove ${item.file.name}`} className="rounded-full transition-transform active:scale-90">
        <IconCircle icon={X} size="md" tone="subtle" />
      </button>
    </li>
  );
}

/** The files added so far (pasted images stay in the text instead). */
export function FileList({ files }: { files: Attachments }) {
  const shown = files.items.filter((i) => !i.inline);
  if (shown.length === 0) return null;
  return (
    <ul className="grid gap-2 sm:grid-cols-2" aria-label="Files to send">
      {shown.map((item) => (
        <FileCard key={item.key} item={item} onRemove={() => files.remove(item.key)} onRetry={() => files.retry(item.key)} />
      ))}
    </ul>
  );
}

function useDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  return {
    over,
    handlers: {
      onDragEnter: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current += 1;
        setOver(true);
      },
      onDragOver: (e: DragEvent) => hasFiles(e) && e.preventDefault(),
      onDragLeave: () => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        onFiles(Array.from(e.dataTransfer.files));
      },
    },
  };
}

const KINDS: { label: string; icon: LucideIcon }[] = [
  { label: "Images", icon: FileImage },
  { label: "PDF", icon: FileType2 },
  { label: "Word and text", icon: FileText },
  { label: "Excel and CSV", icon: FileSpreadsheet },
  { label: "PowerPoint", icon: Presentation },
];

const ORBIT: { icon: LucideIcon; tint: string; at: string }[] = [
  { icon: FileImage, tint: "text-brand-strong bg-brand-soft", at: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2" },
  { icon: FileType2, tint: "text-danger bg-danger-soft", at: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2" },
  { icon: FileSpreadsheet, tint: "text-success bg-success-soft", at: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2" },
  { icon: FileText, tint: "text-ink-2 bg-subtle", at: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2" },
];

/**
 * Where files go: a drop zone with a border of light turning around it and
 * the kinds of files circling the upload button. Drag files onto it, click to
 * choose them, or paste a screenshot in the message. `compact` is the slim
 * version for replies.
 */
export function Uploader({
  files,
  compact = false,
  still = false,
  label = "Attachments",
}: {
  files: Attachments;
  compact?: boolean;
  /** The kinds of files stay in place instead of circling the button */
  still?: boolean;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { over, handlers } = useDrop((list) => files.add(list));
  const count = files.items.filter((i) => !i.inline).length;
  const full = files.items.length >= MAX_FILES;

  const picker = (
    <input
      ref={input}
      type="file"
      multiple
      accept={ACCEPT}
      className="sr-only"
      tabIndex={-1}
      onChange={(e) => {
        files.add(Array.from(e.target.files ?? []));
        e.target.value = "";
      }}
    />
  );
  const browse = () => !full && input.current?.click();

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="hd-drop" data-over={over} {...handlers}>
          <button
            type="button"
            onClick={browse}
            disabled={full}
            className="hd-drop-inner flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors disabled:opacity-60"
          >
            <span className="hd-breathe flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink">
              {over ? <CloudUpload className="size-4" /> : <Paperclip className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{over ? "Let go to attach" : "Attach files"}</span>
              <span className="block truncate text-xs text-muted">Drop them here, click, or paste a screenshot in your message · up to {MAX_MB} MB each</span>
            </span>
            {count > 0 && <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-2 tabular-nums">{count}</span>}
          </button>
          {picker}
        </div>
        <FileList files={files} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium text-ink-2">{label}</p>
        <p className="text-xs text-faint">Optional</p>
      </div>
      <div className="hd-drop" data-over={over} {...handlers}>
        <div className="hd-drop-inner">
          <span className="hd-drop-dots" aria-hidden />
          <button
            type="button"
            onClick={browse}
            disabled={full}
            className="relative flex w-full flex-col items-center gap-4 px-6 pt-9 pb-7 text-center outline-offset-[-6px] disabled:opacity-60"
          >
            {/* the upload button, with the kinds of files going round it */}
            <span className="relative flex size-28 items-center justify-center" aria-hidden>
              <span className="absolute inset-0 rounded-full border border-dashed border-line" />
              <span className={still ? "absolute inset-0" : "hd-orbit"}>
                {ORBIT.map(({ icon: Icon, tint, at }) => (
                  <span key={at} className={cn("absolute flex size-8 items-center justify-center rounded-full shadow-card ring-2 ring-surface", tint, at)}>
                    <Icon className="size-3.5" />
                  </span>
                ))}
              </span>
              <span className="hd-breathe flex size-16 items-center justify-center rounded-full bg-ink text-on-ink shadow-pop">
                <CloudUpload className="size-7" strokeWidth={1.8} />
              </span>
            </span>
            <span>
              <span className="block text-lg font-semibold tracking-tight text-ink">{over ? "Let go to upload" : full ? `${MAX_FILES} files is the most` : "Drop files here"}</span>
              {/* <span className="mt-1 block text-sm text-muted">
                or <span className="font-semibold text-brand-strong underline underline-offset-2">browse your device</span>. You can also paste a screenshot into your message.
              </span> */}
            </span>
            <span className="flex flex-wrap justify-center gap-1.5">
              {KINDS.map(({ label: kind, icon }) => (
                <Badge key={kind} icon={icon}>
                  {kind}
                </Badge>
              ))}
              <Badge icon={Scale}>
                Up to {MAX_MB} MB · {MAX_FILES} files
              </Badge>
            </span>
          </button>
          {picker}
        </div>
      </div>
      <FileList files={files} />
    </div>
  );
}
