"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlignLeft, Check, Headset, Info, Pencil, ShieldCheck, ShieldPlus, TriangleAlert, UserCog, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { Note } from "@/components/ui/Card";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { api, errorMessage } from "@/lib/api";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/cn";
import { SUPER_ADMIN, TIER_LABEL, isBelow } from "@/lib/permissions";
import type { Permission, Role, Tier } from "@/lib/types";
import { PermissionMatrix, fitsTier } from "./PermissionMatrix";

const EMPTY = { name: "", description: "", tier: "agent" as Tier, permissionIds: [] as number[] };

// The levels a custom role can have, highest first
const LEVELS: { tier: Tier; icon: typeof Headset; text: string }[] = [
  { tier: "admin", icon: UserCog, text: "The control room: every report, services, accident types, accounts." },
  { tier: "agent", icon: Headset, text: "Works in a service: its reports, steps and notes; escalates to the control room." },
];

/** "Billing agent" → "billing_agent", the form the server stores. */
function toCode(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, "_");
}

/**
 * One form for both creating and editing a role. With `roleId` it loads the
 * saved role and its permissions from the server and fills the fields from them.
 */
export function RoleForm({
  open,
  roleId,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Set to edit an existing role; leave undefined to create one */
  roleId?: number;
  onClose: () => void;
  onSaved: (role: Role) => void;
}) {
  const editing = roleId !== undefined;
  const { user: me } = useAuth();
  // a new role can only be of a level below your own
  const levels = LEVELS.filter((l) => isBelow(l.tier, me.tier));

  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState<Role | null>(null);
  const [catalog, setCatalog] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError("");
    setForm({ ...EMPTY, tier: levels.at(-1)?.tier ?? "agent" });
    setSaved(null);
    setLoading(true);

    Promise.all([
      api<{ permissions: Permission[] }>("/admin/permissions"),
      roleId === undefined ? null : api<{ role: Role; permissions: Permission[] }>(`/admin/roles/${roleId}`),
    ])
      .then(([all, current]) => {
        if (cancelled) return;
        setCatalog(all.permissions);
        if (current) {
          setSaved(current.role);
          setForm({
            name: humanize(current.role.name),
            description: current.role.description ?? "",
            tier: current.role.tier,
            permissionIds: current.permissions.map((p) => p.id),
          });
        }
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [open, roleId]);

  const isSystem = !!saved?.isSystem;
  const isSuperAdmin = saved?.name === SUPER_ADMIN;
  const code = toCode(form.name);
  const nameError =
    form.name && !/^[a-z][a-z0-9_]{1,99}$/.test(code)
      ? "Start with a letter and use only letters, digits and spaces"
      : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const details = { name: isSystem ? saved!.name : form.name, description: form.description };
      let role: Role;
      if (editing) {
        role = (await api<{ role: Role }>(`/admin/roles/${roleId}`, { method: "PUT", body: details })).role;
        if (!isSuperAdmin) {
          await api(`/admin/roles/${roleId}/permissions`, { method: "PUT", body: { permissionIds: form.permissionIds } });
        }
      } else {
        role = (await api<{ role: Role }>("/admin/roles", { method: "POST", body: { ...details, tier: form.tier, permissionIds: form.permissionIds } })).role;
      }
      onSaved(role);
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
      size="lg"
      icon={editing ? Pencil : ShieldPlus}
      title={editing ? "Edit role" : "Add role"}
      description={editing ? "Change the details and permissions below and save." : "Name the role and choose what it allows."}
      footer={
        <>
          <Button variant="secondary" icon={X} onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="role-form" icon={Check} loading={saving} disabled={loading || !form.name.trim() || !!nameError}>
            {editing ? "Save changes" : "Add role"}
          </Button>
        </>
      }
    >
      {loading ? (
        <FormSkeleton label="Loading role" />
      ) : (
        <form id="role-form" onSubmit={submit} noValidate className="space-y-4">
          {error && (
            <Note icon={TriangleAlert} tone="danger">
              {error}
            </Note>
          )}

          <TextField
            label="Role name"
            icon={ShieldCheck}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Billing agent"
            disabled={isSystem}
            error={nameError}
            hint={isSystem ? "System roles keep their name." : code && !nameError ? `Saved as ${code}` : undefined}
            data-autofocus
            required
          />
          <TextAreaField
            label="Description"
            icon={AlignLeft}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="What is this role for?"
            maxLength={255}
            optional
          />

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink-2">Level</legend>
            {editing ? (
              <p className="flex items-center gap-2 rounded-panel bg-subtle p-3 text-sm text-ink">
                <IconCircle icon={form.tier === "admin" ? UserCog : Headset} size="md" tone="surface" />
                {TIER_LABEL[form.tier]} level. A role keeps its level; make a new role for another.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {levels.map((level) => {
                  const chosen = form.tier === level.tier;
                  return (
                    <button
                      key={level.tier}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() =>
                        // permissions that do not fit the new level are dropped
                        setForm((f) => ({ ...f, tier: level.tier, permissionIds: f.permissionIds.filter((id) => fitsTier(catalog.find((p) => p.id === id)!, level.tier)) }))
                      }
                      className={cn(
                        "flex items-start gap-3 rounded-panel border p-3 text-left transition-colors",
                        chosen ? "border-ink bg-subtle" : "border-line hover:border-faint",
                      )}
                    >
                      <IconCircle icon={level.icon} size="md" tone={chosen ? "ink" : "subtle"} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink">{TIER_LABEL[level.tier]} level</span>
                        <span className="mt-0.5 block text-xs text-muted">{level.text}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <p className="text-sm font-medium text-ink-2">Permissions</p>
              <p className="text-xs text-muted">
                {form.permissionIds.length} of {catalog.filter((p) => fitsTier(p, form.tier)).length} on
              </p>
            </div>
            {isSuperAdmin && (
              <Note icon={Info} className="mb-3">
                Super admin always holds every permission, so these cannot be changed.
              </Note>
            )}
            <PermissionMatrix
              permissions={catalog}
              selected={form.permissionIds}
              onChange={(permissionIds) => setForm((f) => ({ ...f, permissionIds }))}
              disabled={isSuperAdmin}
              tier={form.tier}
            />
          </div>
        </form>
      )}
    </Modal>
  );
}
