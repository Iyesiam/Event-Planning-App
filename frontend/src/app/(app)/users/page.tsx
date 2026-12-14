"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ban, CircleCheck, CircleDot, Eye, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, UserCheck, UsersRound } from "lucide-react";
import { RequirePermission, useAuth } from "@/components/auth/AuthProvider";
import { ActionMenu } from "@/components/ui/ActionMenu";
import type { MenuAction } from "@/components/ui/ActionMenu";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, RoleBadge, UserStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import type { Column, SortState } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ApproveUserForm } from "@/components/users/ApproveUserForm";
import { UserForm } from "@/components/users/UserForm";
import { useUserActions } from "@/components/users/useUserActions";
import { api, errorMessage, query } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { formatDate, formatDateTime, humanize } from "@/lib/format";
import { P, isBelow, topTier } from "@/lib/permissions";
import type { Role, User, UserList } from "@/lib/types";

const STATUS_FILTERS = ["", "active", "suspended", "pending", "deleted"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const DEFAULT_SORT: SortState = { key: "createdAt", order: "desc" };

function statusLabel(user: User) {
  if (user.deletedAt) return "Deleted";
  if (user.status === "pending") return "Pending approval";
  return user.status === "suspended" ? "Inactive" : "Active";
}

function UsersPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const canManage = can(P.MANAGE_USERS);
  // Other pages link here with a filter already applied, e.g. /users?status=pending
  const params = useSearchParams();
  const initialRole = params.get("roleId") ?? "";
  const initialStatus = (STATUS_FILTERS.includes(params.get("status") as StatusFilter) ? params.get("status") : "") as StatusFilter;

  // What the list shows
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [roleId, setRoleId] = useState(initialRole);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [data, setData] = useState<UserList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [form, setForm] = useState<{ open: boolean; userId?: number }>({ open: false });
  const [approving, setApproving] = useState<number | undefined>();

  const filterParams = useMemo(
    () => ({
      search,
      status: status === "deleted" ? "" : status,
      deleted: status === "deleted",
      roleId,
      sort: sort.key,
      order: sort.order,
    }),
    [search, status, roleId, sort],
  );

  // Only the newest request may update the table
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await api<UserList>(`/admin/users${query({ ...filterParams, page, limit: pageSize })}`);
      if (id !== requestId.current) return;
      setData(result);
      setError("");
      // The last row of the last page was removed: step back
      if (result.users.length === 0 && result.total > 0 && page > 1) setPage(result.pages);
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filterParams, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!can(P.VIEW_ROLES)) return;
    api<{ roles: Role[] }>("/admin/roles")
      .then((res) => setRoles(res.roles))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actions = useUserActions(load);

  const changeFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setRoleId("");
    setPage(1);
  };

  const exportAll = async () => {
    try {
      const all: User[] = [];
      for (let p = 1; ; p++) {
        const result = await api<UserList>(`/admin/users${query({ ...filterParams, page: p, limit: 100 })}`);
        all.push(...result.users);
        if (p >= result.pages) break;
      }
      downloadCsv(
        "users",
        [
          { header: "Name", value: (u) => u.fullName },
          { header: "Email", value: (u) => u.email },
          { header: "Phone", value: (u) => u.phone },
          { header: "Roles", value: (u) => u.roles.map((r) => humanize(r.name)).join("; ") },
          { header: "Branch", value: (u) => u.branchName },
          { header: "Status", value: statusLabel },
          { header: "Joined", value: (u) => formatDateTime(u.createdAt) },
          { header: "Last login", value: (u) => (u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never") },
        ],
        all,
      );
      toast.success(`Exported ${all.length} user${all.length === 1 ? "" : "s"}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  // accounts at or above your level are managed from higher up: you can only view them
  const manageable = (user: User) => canManage && (user.id === me.id || isBelow(topTier(user.roles), me.tier));

  const rowActions = (user: User): MenuAction[] => {
    if (user.deletedAt) {
      return manageable(user) ? [{ label: "Restore", icon: RotateCcw, onSelect: () => actions.restore(user) }] : [];
    }
    const list: MenuAction[] = [{ label: "View", icon: Eye, href: `/users/${user.id}` }];
    if (!manageable(user)) return list;

    list.push({ label: "Edit", icon: Pencil, onSelect: () => setForm({ open: true, userId: user.id }) });
    if (user.id !== me.id) {
      list.push(
        user.status === "active"
          ? { label: "Deactivate", icon: Ban, onSelect: () => actions.deactivate(user) }
          : user.status === "pending"
            ? { label: "Approve", icon: UserCheck, onSelect: () => setApproving(user.id) }
            : { label: "Activate", icon: CircleCheck, onSelect: () => actions.activate(user) },
        { label: "Delete", icon: Trash2, tone: "danger", separated: true, onSelect: () => actions.remove(user) },
      );
    }
    return list;
  };

  const columns: Column<User>[] = [
    {
      key: "fullName",
      header: "User",
      sortable: true,
      render: (user) => (
        <div className="flex items-center gap-3">
          <Avatar name={user.fullName} />
          <div className="min-w-0">
            {user.deletedAt ? (
              <p className="truncate font-semibold text-ink">{user.fullName}</p>
            ) : (
              <Link href={`/users/${user.id}`} className="block truncate font-semibold text-ink hover:text-brand-strong">
                {user.fullName}
                {user.id === me.id && <span className="ml-1.5 font-normal text-muted">(you)</span>}
              </Link>
            )}
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>
      ),
    },
    { key: "phone", header: "Phone", className: "hidden xl:table-cell", render: (user) => user.phone ?? <span className="text-faint">—</span> },
    {
      key: "branch",
      header: "Branch",
      className: "hidden lg:table-cell",
      render: (user) => (user.branchName ? <Badge icon={UsersRound}>{user.branchName}</Badge> : <span className="text-faint">—</span>),
    },
    {
      key: "roles",
      header: "Roles",
      render: (user) =>
        user.roles.length === 0 ? (
          <span className="text-faint">No role</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {user.roles.map((role) => (
              <RoleBadge key={role.id} name={role.name} muted={!role.isActive} />
            ))}
          </div>
        ),
    },
    { key: "status", header: "Status", sortable: true, render: (user) => <UserStatusBadge status={user.status} deleted={!!user.deletedAt} /> },
    { key: "createdAt", header: "Joined", sortable: true, className: "hidden md:table-cell whitespace-nowrap", render: (user) => formatDate(user.createdAt) },
    {
      key: "lastLoginAt",
      header: "Last login",
      sortable: true,
      className: "hidden lg:table-cell whitespace-nowrap",
      render: (user) => (user.lastLoginAt ? formatDateTime(user.lastLoginAt) : <span className="text-faint">Never</span>),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-16",
      render: (user) => <ActionMenu label={`Actions for ${user.fullName}`} actions={rowActions(user)} />,
    },
  ];

  return (
    <>
      <PageHeader
        icon={UsersRound}
        title="Users"
        subtitle="Everyone with an account: reporters and staff."
        actions={
          canManage && (
            <Button icon={Plus} onClick={() => setForm({ open: true })}>
              Add user
            </Button>
          )
        }
      />

      <DataTable
        label="Users"
        columns={columns}
        rows={data?.users ?? []}
        rowKey={(user) => user.id}
        rowHref={(user) => `/users/${user.id}`}
        loading={loading}
        error={error}
        onRetry={load}
        search={search}
        onSearch={changeFilter(setSearch)}
        searchPlaceholder="Search name, email or phone"
        filters={
          <>
            <Select label="Filter by status" icon={CircleDot} value={status} onChange={(e) => changeFilter(setStatus)(e.target.value as StatusFilter)} className="w-44">
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Inactive</option>
              <option value="pending">Pending approval</option>
              <option value="deleted">Deleted</option>
            </Select>
            {roles.length > 0 && (
              <Select label="Filter by role" icon={ShieldCheck} value={roleId} onChange={(e) => changeFilter(setRoleId)(e.target.value)} className="w-44">
                <option value="">All roles</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {humanize(role.name)}
                  </option>
                ))}
              </Select>
            )}
          </>
        }
        filtered={!!(search || status || roleId)}
        onClearFilters={clearFilters}
        sort={sort}
        onSort={changeFilter(setSort)}
        page={page}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPage={setPage}
        onPageSize={changeFilter(setPageSize)}
        onExport={exportAll}
        emptyTitle="No users yet"
        emptyHint={canManage ? "Add the first one with the button above." : undefined}
      />

      <ApproveUserForm
        open={approving !== undefined}
        userId={approving}
        roles={roles}
        onClose={() => setApproving(undefined)}
        onApproved={(user) => {
          toast.success(`${user.fullName} was approved and can now log in`);
          setApproving(undefined);
          load();
        }}
      />

      <UserForm
        open={form.open}
        userId={form.userId}
        roles={roles}
        onClose={() => setForm({ open: false })}
        onSaved={(user) => {
          toast.success(form.userId ? `${user.fullName} was updated` : `${user.fullName} was added`);
          setForm({ open: false });
          load();
        }}
      />
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_USERS}>
      <Suspense>
        <UsersPage />
      </Suspense>
    </RequirePermission>
  );
}
