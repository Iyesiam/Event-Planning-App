"use client";

import { Ban, CircleCheck, RotateCcw, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/Confirm";
import type { ConfirmOptions } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { humanize } from "@/lib/format";
import type { Role } from "@/lib/types";

/** The confirm-then-call flows for a role, shared by the list and the view page. */
export function useRoleActions(onChanged: () => void) {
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

  const people = (role: Role) => (role.userCount === 1 ? "1 user" : `${role.userCount} users`);

  return {
    activate: (role: Role) =>
      run(
        {
          title: `Activate ${humanize(role.name)}?`,
          message: `The ${people(role)} holding this role get its permissions back straight away.`,
          confirmLabel: "Activate",
          tone: "success",
          icon: CircleCheck,
        },
        { path: `/admin/roles/${role.id}/activate`, method: "PUT" },
        `${humanize(role.name)} is active again`,
      ),

    deactivate: (role: Role) =>
      run(
        {
          title: `Deactivate ${humanize(role.name)}?`,
          message: `The role stays assigned to ${people(role)} but grants nothing until it is activated again.`,
          confirmLabel: "Deactivate",
          tone: "warning",
          icon: Ban,
        },
        { path: `/admin/roles/${role.id}/deactivate`, method: "PUT" },
        `${humanize(role.name)} was deactivated`,
      ),

    /** `after` replaces the reload, for a page that leaves once its record is gone. */
    remove: (role: Role, after?: () => void) =>
      run(
        {
          title: `Delete ${humanize(role.name)}?`,
          message: "The role is removed from the list. You can restore it later from the Deleted filter.",
          confirmLabel: "Delete",
          tone: "danger",
          icon: Trash2,
        },
        { path: `/admin/roles/${role.id}`, method: "DELETE" },
        `${humanize(role.name)} was deleted`,
        after,
      ),

    restore: (role: Role) =>
      run(
        {
          title: `Restore ${humanize(role.name)}?`,
          message: "The role returns to the list with the permissions it had before.",
          confirmLabel: "Restore",
          tone: "brand",
          icon: RotateCcw,
        },
        { path: `/admin/roles/${role.id}/restore`, method: "PUT" },
        `${humanize(role.name)} was restored`,
      ),
  };
}
