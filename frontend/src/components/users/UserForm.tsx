"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Check, Lock, Mail, Pencil, Phone, TriangleAlert, UserRound, UserRoundPlus, UsersRound, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Note } from "@/components/ui/Card";
import { SelectField, TextField } from "@/components/ui/Field";
import { useBranchList } from "@/components/branches/useBranchList";
import { Modal } from "@/components/ui/Modal";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { api, errorMessage } from "@/lib/api";
import type { Role, User } from "@/lib/types";
import { RolePicker } from "./RolePicker";

const EMPTY = { fullName: "", email: "", phone: "", password: "", roleIds: [] as number[], branchId: "" };

/**
 * One form for both creating and editing a user. With `userId` it loads the
 * saved record from the server and fills the fields from it.
 */
export function UserForm({
  open,
  userId,
  roles,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Set to edit an existing user; leave undefined to create one */
  userId?: number;
  /** Roles that can be assigned. Empty if the signed-in user cannot see roles. */
  roles: Role[];
  onClose: () => void;
  onSaved: (user: User) => void;
}) {
  const { user: me } = useAuth();
  const branches = useBranchList();
  const editing = userId !== undefined;
  const isSelf = userId === me.id;

  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(EMPTY);
    if (userId === undefined) return;

    let cancelled = false;
    setLoading(true);
    api<{ user: User }>(`/admin/users/${userId}`)
      .then(({ user }) => {
        if (cancelled) return;
        setForm({
          fullName: user.fullName,
          email: user.email,
          phone: user.phone ?? "",
          password: "",
          roleIds: user.roles.map((r) => r.id),
          branchId: user.branchId ? String(user.branchId) : "",
        });
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, userId]);

  const set = (key: "fullName" | "email" | "phone" | "password") => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const passwordError =
    form.password && form.password.length < 8 ? "Use at least 8 characters" : undefined;
  const complete = form.fullName.trim() && form.email.trim() && (editing || form.password.length >= 8) && !passwordError;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const body = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        // without the service list there is nothing to choose: leave it as it is
        ...(branches.length ? { branchId: form.branchId ? Number(form.branchId) : null } : {}),
        ...(form.password ? { password: form.password } : {}),
        // Your own roles are fixed, and without the role list there is nothing to choose
        ...(isSelf || roles.length === 0 ? {} : { roleIds: form.roleIds }),
      };
      const { user } = editing
        ? await api<{ user: User }>(`/admin/users/${userId}`, { method: "PUT", body })
        : await api<{ user: User }>("/admin/users", { method: "POST", body });
      onSaved(user);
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
      icon={editing ? Pencil : UserRoundPlus}
      title={editing ? "Edit user" : "Add user"}
      description={editing ? "Change the details below and save." : "Create an account that can log in straight away."}
      footer={
        <>
          <Button variant="secondary" icon={X} onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" icon={Check} loading={saving} disabled={loading || !complete}>
            {editing ? "Save changes" : "Add user"}
          </Button>
        </>
      }
    >
      {loading ? (
        <FormSkeleton label="Loading user" />
      ) : (
        <form id="user-form" onSubmit={submit} noValidate className="space-y-4">
          {error && (
            <Note icon={TriangleAlert} tone="danger">
              {error}
            </Note>
          )}

          <TextField label="Full name" icon={UserRound} value={form.fullName} onChange={set("fullName")} placeholder="e.g. Aline Uwase" autoComplete="off" data-autofocus required />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Email" icon={Mail} type="email" value={form.email} onChange={set("email")} placeholder="name@example.com" autoComplete="off" required />
            <TextField label="Phone number" icon={Phone} type="tel" value={form.phone} onChange={set("phone")} placeholder="+250 788 000 000" autoComplete="off" optional />
          </div>
          <TextField
            label={editing ? "New password" : "Password"}
            icon={Lock}
            type="password"
            value={form.password}
            onChange={set("password")}
            placeholder={editing ? "Leave blank to keep the current one" : "At least 8 characters"}
            autoComplete="new-password"
            error={passwordError}
            hint={editing ? "Setting a new password signs the user out everywhere." : undefined}
            optional={editing}
          />

          {branches.length > 0 && (
            <SelectField
              label="Branch"
              icon={UsersRound}
              value={form.branchId}
              onChange={(e) => setForm((f) => ({ ...f, branchId: e.target.value }))}
              hint="Staff at a branch work its orders. Leave it empty for head office and for customers."
            >
              <option value="">No branch (head office)</option>
              {branches.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
          )}

          {roles.length > 0 && (
            <RolePicker
              roles={roles}
              selected={form.roleIds}
              onChange={(roleIds) => setForm((f) => ({ ...f, roleIds }))}
              disabled={isSelf}
              hint={
                isSelf
                  ? "You cannot change your own roles. Ask another administrator."
                  : "A user can hold several roles; their permissions add up."
              }
            />
          )}
        </form>
      )}
    </Modal>
  );
}
