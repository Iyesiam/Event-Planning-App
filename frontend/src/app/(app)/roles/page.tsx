"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Ban, CircleCheck, CircleDot, Eye, Layers, Pencil, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { RequirePermission, useAuth } from "@/components/auth/AuthProvider";
import { RoleForm } from "@/components/roles/RoleForm";
import { useRoleActions } from "@/components/roles/useRoleActions";
import { ActionMenu } from "@/components/ui/ActionMenu";
import type { MenuAction } from "@/components/ui/ActionMenu";
import { ActiveBadge, RoleTypeBadge, TierBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import type { Column } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { humanize } from "@/lib/format";
import { P, isBelow } from "@/lib/permissions";
import type { Role } from "@/lib/types";
import { useClientTable } from "@/lib/useClientTable";

type StatusFilter = "" | "active" | "inactive" | "deleted";
type TypeFilter = "" | "system" | "custom";

function RolesPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const canManage = can(P.MANAGE_ROLES);

  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [type, setType] = useState<TypeFilter>("");
  const [form, setForm] = useState<{ open: boolean; roleId?: number }>({ open: false });

  const showDeleted = status === "deleted";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRoles((await api<{ roles: Role[] }>(`/admin/roles${showDeleted ? "?deleted=true" : ""}`)).roles);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showDeleted]);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useRoleActions(load);

  const filter = useCallback(
    (role: Role) =>
      (status === "" || status === "deleted" || role.isActive === (status === "active")) &&
      (type === "" || role.isSystem === (type === "system")),
    [status, type],
  );

  const { table, matching, resetSearch, resetPage } = useClientTable(roles, {
    searchText: (role) => `${role.name} ${humanize(role.name)} ${role.description ?? ""}`,
    sortValue: {
      name: (role) => role.name,
      permissions: (role) => role.permissionIds?.length ?? 0,
      users: (role) => role.userCount,
      status: (role) => (role.isActive ? 0 : 1),
    },
    initialSort: { key: "name", order: "asc" },
    filter,
  });

  const exportAll = () => {
    downloadCsv(
      "roles",
      [
        { header: "Role", value: (r) => humanize(r.name) },
        { header: "Code", value: (r) => r.name },
        { header: "Description", value: (r) => r.description },
        { header: "Level", value: (r) => r.tier },
        { header: "Type", value: (r) => (r.isSystem ? "System" : "Custom") },
        { header: "Permissions", value: (r) => r.permissionIds?.length ?? 0 },
        { header: "Users", value: (r) => r.userCount },
        { header: "Status", value: (r) => (r.deletedAt ? "Deleted" : r.isActive ? "Active" : "Inactive") },
      ],
      matching,
    );
    toast.success(`Exported ${matching.length} role${matching.length === 1 ? "" : "s"}`);
  };

  // roles at or above your own level are only for viewing
  const manageable = (role: Role) => canManage && isBelow(role.tier, me.tier);

  const rowActions = (role: Role): MenuAction[] => {
    if (role.deletedAt) {
      return manageable(role) ? [{ label: "Restore", icon: RotateCcw, onSelect: () => actions.restore(role) }] : [];
    }
    const list: MenuAction[] = [{ label: "View", icon: Eye, href: `/roles/${role.id}` }];
    if (!manageable(role)) return list;

    list.push({ label: "Edit", icon: Pencil, onSelect: () => setForm({ open: true, roleId: role.id }) });
    if (!role.isActive) {
      list.push({ label: "Activate", icon: CircleCheck, onSelect: () => actions.activate(role) });
    } else if (!role.isSystem) {
      list.push({ label: "Deactivate", icon: Ban, onSelect: () => actions.deactivate(role) });
    }
    if (!role.isSystem) {
      list.push({ label: "Delete", icon: Trash2, tone: "danger", separated: true, onSelect: () => actions.remove(role) });
    }
    return list;
  };

  const columns: Column<Role>[] = [
    {
      key: "name",
      header: "Role",
      sortable: true,
      render: (role) => (
        <div className="flex items-center gap-3">
          <IconCircle icon={ShieldCheck} size="xl" />
          <div className="min-w-0">
            {role.deletedAt ? (
              <p className="font-semibold text-ink">{humanize(role.name)}</p>
            ) : (
              <Link href={`/roles/${role.id}`} className="font-semibold text-ink hover:text-brand-strong">
                {humanize(role.name)}
              </Link>
            )}
            <p className="max-w-md truncate text-xs text-muted">{role.description ?? "No description"}</p>
          </div>
        </div>
      ),
    },
    { key: "tier", header: "Level", render: (role) => <TierBadge tier={role.tier} /> },
    { key: "type", header: "Type", render: (role) => <RoleTypeBadge system={role.isSystem} /> },
    { key: "permissions", header: "Permissions", sortable: true, align: "right", className: "tabular-nums", render: (role) => role.permissionIds?.length ?? 0 },
    { key: "users", header: "Users", sortable: true, align: "right", className: "tabular-nums", render: (role) => role.userCount },
    { key: "status", header: "Status", sortable: true, render: (role) => <ActiveBadge active={role.isActive} deleted={!!role.deletedAt} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-16",
      render: (role) => <ActionMenu label={`Actions for ${humanize(role.name)}`} actions={rowActions(role)} />,
    },
  ];

  return (
    <>
      <PageHeader
        icon={ShieldCheck}
        title="Roles"
        subtitle="A role is a named set of permissions. Users get their access from the roles they hold."
        actions={
          canManage && (
            <Button icon={Plus} onClick={() => setForm({ open: true })}>
              Add role
            </Button>
          )
        }
      />

      <DataTable
        label="Roles"
        columns={columns}
        rowKey={(role) => role.id}
        rowHref={(role) => `/roles/${role.id}`}
        loading={loading}
        error={error}
        onRetry={load}
        {...table}
        searchPlaceholder="Search roles"
        filters={
          <>
            <Select
              label="Filter by status"
              icon={CircleDot}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusFilter);
                resetPage();
              }}
              className="w-44"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="deleted">Deleted</option>
            </Select>
            <Select
              label="Filter by type"
              icon={Layers}
              value={type}
              onChange={(e) => {
                setType(e.target.value as TypeFilter);
                resetPage();
              }}
              className="w-40"
            >
              <option value="">All types</option>
              <option value="system">System</option>
              <option value="custom">Custom</option>
            </Select>
          </>
        }
        filtered={!!(table.search || status || type)}
        onClearFilters={() => {
          resetSearch();
          setStatus("");
          setType("");
        }}
        onExport={exportAll}
        emptyTitle={showDeleted ? "No deleted roles" : "No roles yet"}
      />

      <RoleForm
        open={form.open}
        roleId={form.roleId}
        onClose={() => setForm({ open: false })}
        onSaved={(role) => {
          toast.success(form.roleId ? `${humanize(role.name)} was updated` : `${humanize(role.name)} was added`);
          setForm({ open: false });
          load();
        }}
      />
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_ROLES}>
      <RolesPage />
    </RequirePermission>
  );
}
