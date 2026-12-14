"use client";

import { Ban, CircleCheck, RotateCcw, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

type Words = { activate: string; deactivate: string; remove: string; restore: string };

/**
 * Activate, deactivate, delete (soft) and restore for a kind of record, each
 * behind a confirmation that says what happens. `path` is the record's API
 * address; `words` what each step means for it.
 */
export function useRecordActions(onChanged: () => void) {
  const confirm = useConfirm();
  const toast = useToast();

  const run = async (opts: { title: string; message: string; label: string; tone: "success" | "warning" | "danger" | "brand"; icon: typeof Ban; path: string; method: "PUT" | "DELETE" }, after?: () => void) => {
    let message = "";
    const ok = await confirm({
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.label,
      tone: opts.tone,
      icon: opts.icon,
      action: async () => {
        message = (await api<{ message: string }>(opts.path, { method: opts.method })).message;
      },
    });
    if (ok) {
      toast.success(message || "Done");
      (after ?? onChanged)();
    }
    return ok;
  };

  return {
    activate: (name: string, path: string, words: Pick<Words, "activate">) =>
      run({ title: `Activate ${name}?`, message: words.activate, label: "Activate", tone: "success", icon: CircleCheck, path: `${path}/activate`, method: "PUT" }),
    deactivate: (name: string, path: string, words: Pick<Words, "deactivate">) =>
      run({ title: `Deactivate ${name}?`, message: words.deactivate, label: "Deactivate", tone: "warning", icon: Ban, path: `${path}/deactivate`, method: "PUT" }),
    remove: (name: string, path: string, words: Pick<Words, "remove">, after?: () => void) =>
      run({ title: `Delete ${name}?`, message: words.remove, label: "Delete", tone: "danger", icon: Trash2, path, method: "DELETE" }, after),
    restore: (name: string, path: string, words: Pick<Words, "restore">) =>
      run({ title: `Restore ${name}?`, message: words.restore, label: "Restore", tone: "brand", icon: RotateCcw, path: `${path}/restore`, method: "PUT" }),
  };
}
