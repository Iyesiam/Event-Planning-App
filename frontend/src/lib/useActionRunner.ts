"use client";

import { useConfirm } from "@/components/ui/Confirm";
import type { ConfirmOptions } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

export type ActionRequest = { path: string; method: "PUT" | "DELETE"; withReason?: boolean };

/**
 * The confirm → call → toast → refresh flow that every row action uses.
 * `run` resolves to true when the action went through.
 */
export function useActionRunner(onChanged: () => void) {
  const confirm = useConfirm();
  const toast = useToast();

  return async function run(options: Omit<ConfirmOptions, "action">, request: ActionRequest, done: string, after: () => void = onChanged) {
    const confirmed = await confirm({
      ...options,
      action: (reason) => api(request.path, { method: request.method, body: request.withReason ? { reason } : undefined }),
    });
    if (confirmed) {
      toast.success(done);
      after();
    }
    return confirmed;
  };
}
