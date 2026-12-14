"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CircleHelp, MessageSquareText, TriangleAlert, X } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { Note } from "./Card";
import { TextAreaField } from "./Field";
import { Modal } from "./Modal";

type Tone = "danger" | "warning" | "success" | "brand";

export type ConfirmOptions = {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: Tone;
  icon?: LucideIcon;
  /** Asks for text before confirming, e.g. a reason the other person will see */
  input?: { label: string; placeholder?: string; required?: boolean };
  /** Runs when the user confirms, with the text if `input` was set. The dialog shows progress and any error it throws. */
  action: (input: string) => Promise<unknown>;
};

const ICON_TONES: Record<Tone, string> = {
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
  brand: "bg-brand-soft text-brand-strong",
};

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

/** `const confirm = useConfirm(); const done = await confirm({...})` */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return confirm;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ options: ConfirmOptions; resolve: (done: boolean) => void } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setError("");
        setText("");
        setRequest({ options, resolve });
      }),
    [],
  );

  const close = (done: boolean) => {
    request?.resolve(done);
    setRequest(null);
    setBusy(false);
  };

  const run = async () => {
    if (!request) return;
    setBusy(true);
    setError("");
    try {
      await request.options.action(text.trim());
      close(true);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const options = request?.options;
  const tone = options?.tone ?? "brand";
  const Icon = options?.icon ?? CircleHelp;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={!!request} onClose={() => close(false)} title={options?.title ?? ""} size="sm" locked={busy} hideHeader>
        {options && (
          <div className="pt-8 text-center">
            <span className={cn("mx-auto flex size-14 items-center justify-center rounded-full", ICON_TONES[tone])}>
              <Icon className="size-6" aria-hidden />
            </span>
            <p className="mt-5 text-lg font-semibold text-ink">{options.title}</p>
            <div className="mt-2 text-sm leading-relaxed text-muted">{options.message}</div>

            {options.input && (
              <div className="mt-5 text-left">
                <TextAreaField
                  label={options.input.label}
                  icon={MessageSquareText}
                  placeholder={options.input.placeholder}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={255}
                  data-autofocus
                />
              </div>
            )}

            {error && (
              <Note icon={TriangleAlert} tone="danger" className="mt-4 text-left">
                {error}
              </Note>
            )}

            <div className="mt-7 grid grid-cols-2 gap-3">
              <Button variant="secondary" icon={X} onClick={() => close(false)} disabled={busy} data-autofocus={!options.input || undefined}>
                {options.cancelLabel ?? "Cancel"}
              </Button>
              <Button variant={tone === "danger" ? "danger" : tone === "brand" ? "primary" : "dark"} icon={Icon} onClick={run} loading={busy} disabled={!!options.input?.required && !text.trim()}>
                {options.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}
