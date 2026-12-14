"use client";

import { Ban, CircleCheck, RotateCcw, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/Confirm";
import type { ConfirmOptions } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

type Rec = { id: number; name: string };

/** What each action does to this kind of record, in words shown before confirming. */
export type ActionWords<T> = { activate: (r: T) => string; deactivate: (r: T) => string; remove: (r: T) => string };

/**
 * The confirm-then-call flows every setup record shares (activate, deactivate,
 * delete, restore), for its list and its view page. `base`: the API path,
 * e.g. "/admin/services".
 */
export function useRecordActions<T extends Rec>(base: string, words: ActionWords<T>, onChanged: () => void) {
  const confirm = useConfirm();
  const toast = useToast();

  const run = async (options: Omit<ConfirmOptions, "action">, request: { path: string; method: "PUT" | "DELETE" }, after: () => void = onChanged) => {
    let message = "";
    const confirmed = await confirm({
      ...options,
      action: async () => {
        message = (await api<{ message: string }>(request.path, { method: request.method })).message;
      },
    });
    if (confirmed) {
      toast.success(message || "Done");
      after();
    }
    return confirmed;
  };

  return {
    activate: (r: T) => run({ title: `Activate ${r.name}?`, message: words.activate(r), confirmLabel: "Activate", tone: "success", icon: CircleCheck }, { path: `${base}/${r.id}/activate`, method: "PUT" }),
    deactivate: (r: T) => run({ title: `Deactivate ${r.name}?`, message: words.deactivate(r), confirmLabel: "Deactivate", tone: "warning", icon: Ban }, { path: `${base}/${r.id}/deactivate`, method: "PUT" }),
    /** `after` replaces the reload, for a page that leaves once its record is gone. */
    remove: (r: T, after?: () => void) =>
      run({ title: `Delete ${r.name}?`, message: words.remove(r), confirmLabel: "Delete", tone: "danger", icon: Trash2 }, { path: `${base}/${r.id}`, method: "DELETE" }, after),
    restore: (r: T) =>
      run({ title: `Restore ${r.name}?`, message: "It comes back inactive: activate it when it is ready.", confirmLabel: "Restore", tone: "brand", icon: RotateCcw }, { path: `${base}/${r.id}/restore`, method: "PUT" }),
  };
}
