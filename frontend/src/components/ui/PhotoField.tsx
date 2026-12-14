"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { api, errorMessage } from "@/lib/api";
import type { PhotoValue } from "@/lib/admin";
import { cn } from "@/lib/cn";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_MB = 8;

/**
 * A photo for a dish or a branch: shown as it will look, uploaded the moment
 * it is chosen (the form then saves which photo to use), or taken away.
 */
export function PhotoField({ label, value, onChange, round = false, hint }: { label: string; value: PhotoValue; onChange: (v: PhotoValue) => void; round?: boolean; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (!ACCEPT.split(",").includes(file.type)) return setError("Choose a JPEG, PNG or WebP photo");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`The photo is over ${MAX_MB} MB: choose a smaller one`);
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const r = await api<{ file: { id: string; url: string; claimToken: string } }>("/files", { method: "POST", body });
      onChange({ id: r.file.id, claimToken: r.file.claimToken, url: r.file.url });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={cn("relative flex size-24 shrink-0 items-center justify-center overflow-hidden border border-dashed border-line bg-subtle hover:border-faint", round ? "rounded-full" : "rounded-panel")}
          aria-label={value ? `Change the ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.url} alt="" className="size-full object-cover" />
          ) : (
            <IconCircle icon={ImagePlus} size="xl" tone="surface" />
          )}
          {busy && <span className="absolute inset-0 animate-pulse bg-surface/60" aria-hidden />}
        </button>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" icon={Upload} loading={busy} onClick={() => input.current?.click()}>
              {value ? "Change" : "Upload"}
            </Button>
            {value && (
              <Button type="button" size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(null)} disabled={busy}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{hint ?? `JPEG, PNG or WebP, up to ${MAX_MB} MB.`}</p>
          {error && <p className="text-xs font-medium text-danger">{error}</p>}
        </div>
      </div>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
