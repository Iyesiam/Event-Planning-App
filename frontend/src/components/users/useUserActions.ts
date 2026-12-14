"use client";

import { Ban, CircleCheck, RotateCcw, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/Confirm";
import type { ConfirmOptions } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

/** The confirm-then-call flows for a user row, shared by the list and the view page. */
export function useUserActions(onChanged: () => void) {
  const confirm = useConfirm();
  const toast = useToast();

  const run = async (
    options: Omit<ConfirmOptions, "action">,
    request: { path: string; method: "PUT" | "DELETE" },
    done: string,
    after: () => void = onChanged,
  ) => {
    const confirmed = await confirm({ ...options, action: () => api(request.path, { method: request.method }) });
    if (confirmed) {
      toast.success(done);
      after();
    }
    return confirmed;
  };

  return {
    activate: (user: User) =>
      run(
        {
          title: `Activate ${user.fullName}?`,
          message: "They will be able to log in and use their roles again.",
          confirmLabel: "Activate",
          tone: "success",
          icon: CircleCheck,
        },
        { path: `/admin/users/${user.id}/activate`, method: "PUT" },
        `${user.fullName} is active again`,
      ),

    deactivate: (user: User) =>
      run(
        {
          title: `Deactivate ${user.fullName}?`,
          message: "They will be signed out straight away and cannot log in until the account is activated again.",
          confirmLabel: "Deactivate",
          tone: "warning",
          icon: Ban,
        },
        { path: `/admin/users/${user.id}/suspend`, method: "PUT" },
        `${user.fullName} was deactivated`,
      ),

    /** `after` replaces the reload, for a page that leaves once its record is gone. */
    remove: (user: User, after?: () => void) =>
      run(
        {
          title: `Delete ${user.fullName}?`,
          message: "They will be signed out and removed from the list. You can restore the account later from the Deleted filter.",
          confirmLabel: "Delete",
          tone: "danger",
          icon: Trash2,
        },
        { path: `/admin/users/${user.id}`, method: "DELETE" },
        `${user.fullName} was deleted`,
        after,
      ),

    restore: (user: User) =>
      run(
        {
          title: `Restore ${user.fullName}?`,
          message: "The account returns to the list with the roles it had before.",
          confirmLabel: "Restore",
          tone: "brand",
          icon: RotateCcw,
        },
        { path: `/admin/users/${user.id}/restore`, method: "PUT" },
        `${user.fullName} was restored`,
      ),
  };
}
