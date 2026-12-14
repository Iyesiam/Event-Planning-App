"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, Mail, Phone, TriangleAlert, UserCheck, X } from "lucide-react";
import { RoleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Detail, Note } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Role, User } from "@/lib/types";
import { RolePicker } from "./RolePicker";

/**
 * Approves a pending sign-up: shows who is asking and what they signed up as,
 * lets the admin confirm or change the roles, then activates the account.
 */
export function ApproveUserForm({
  open,
  userId,
  roles,
  onClose,
  onApproved,
}: {
  open: boolean;
  userId?: number;
  /** Roles that can be assigned. Empty if the signed-in user cannot see roles. */
  roles: Role[];
  onClose: () => void;
  onApproved: (user: User) => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || userId === undefined) return;
    let cancelled = false;
    setError("");
    setUser(null);
    api<{ user: User }>(`/admin/users/${userId}`)
      .then((res) => {
        if (cancelled) return;
        setUser(res.user);
        // Starts from what the person asked for when they signed up
        setRoleIds(res.user.roles.map((r) => r.id));
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [open, userId]);

  const canChooseRoles = roles.length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await api<{ user: User }>(`/admin/users/${userId}/activate`, {
        method: "PUT",
        body: canChooseRoles ? { roleIds } : {},
      });
      onApproved(res.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={saving}
      icon={UserCheck}
      title="Approve account"
      description="Check who is asking, confirm the role, and let them in."
      footer={
        <>
          <Button variant="secondary" icon={X} onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="approve-form"
            icon={UserCheck}
            loading={saving}
            disabled={!user || (canChooseRoles && roleIds.length === 0)}
          >
            Approve and activate
          </Button>
        </>
      }
    >
      {!user && !error ? (
        <FormSkeleton label="Loading account" />
      ) : (
        <form id="approve-form" onSubmit={submit} noValidate className="space-y-5">
          {error && (
            <Note icon={TriangleAlert} tone="danger">
              {error}
            </Note>
          )}

          {user && (
            <>
              <div className="rounded-panel bg-subtle p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base font-semibold text-ink">{user.fullName}</p>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    Signed up as
                    {user.roles.map((role) => (
                      <RoleBadge key={role.id} name={role.name} tone="brand" />
                    ))}
                  </span>
                </div>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Detail icon={Mail} label="Email">{user.email}</Detail>
                  <Detail icon={Phone} label="Phone">{user.phone ?? "Not provided"}</Detail>
                  <Detail icon={CalendarDays} label="Signed up">{formatDateTime(user.createdAt)}</Detail>
                </dl>
              </div>

              {canChooseRoles && (
                <RolePicker
                  roles={roles}
                  selected={roleIds}
                  onChange={setRoleIds}
                  hint="The role they asked for is already ticked. Change it if they should be something else."
                />
              )}
            </>
          )}
        </form>
      )}
    </Modal>
  );
}
