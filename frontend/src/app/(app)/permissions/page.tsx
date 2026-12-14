"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Boxes, Eye, KeyRound } from "lucide-react";
import { RequirePermission } from "@/components/auth/AuthProvider";
import { ModuleBadge, PermissionLevels } from "@/components/ui/Badge";
import { IconLink } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import type { Column } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { humanize } from "@/lib/format";
import { P } from "@/lib/permissions";
import type { Permission, Role } from "@/lib/types";
import { useClientTable } from "@/lib/useClientTable";

type Row = Permission & { roles: Role[] };

function PermissionsPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [module, setModule] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ permissions }, { roles }] = await Promise.all([
        api<{ permissions: Permission[] }>("/admin/permissions"),
        api<{ roles: Role[] }>("/admin/roles"),
      ]);
      setRows(permissions.map((p) => ({ ...p, roles: roles.filter((r) => r.permissionIds?.includes(p.id)) })));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const modules = useMemo(() => [...new Set(rows.map((r) => r.module))].sort(), [rows]);
  const filter = useCallback((row: Row) => !module || row.module === module, [module]);

  const { table, matching, resetSearch, resetPage } = useClientTable(rows, {
    searchText: (row) => `${row.name} ${humanize(row.name)} ${row.module} ${row.description ?? ""}`,
    sortValue: {
      name: (row) => row.name,
      module: (row) => row.module,
      roles: (row) => row.roles.length,
    },
    initialSort: { key: "module", order: "asc" },
    filter,
  });

  const exportAll = () => {
    downloadCsv(
      "permissions",
      [
        { header: "Permission", value: (r) => humanize(r.name) },
        { header: "Code", value: (r) => r.name },
        { header: "Module", value: (r) => humanize(r.module) },
        { header: "For", value: (r) => (r.own ? "reporters" : (r.tiers ?? []).join(", ")) },
        { header: "Description", value: (r) => r.description },
        { header: "Granted by roles", value: (r) => r.roles.map((role) => humanize(role.name)).join("; ") },
      ],
      matching,
    );
    toast.success(`Exported ${matching.length} permission${matching.length === 1 ? "" : "s"}`);
  };

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "Permission",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          <IconCircle icon={KeyRound} size="xl" />
          <div className="min-w-0">
            <Link href={`/permissions/${row.id}`} className="font-semibold text-ink hover:text-brand-strong">
              {humanize(row.name)}
            </Link>
            <p className="font-mono text-xs text-muted">{row.name}</p>
          </div>
        </div>
      ),
    },
    { key: "module", header: "Module", sortable: true, render: (row) => <ModuleBadge module={row.module} /> },
    { key: "levels", header: "For", render: (row) => <PermissionLevels tiers={row.tiers} own={row.own} /> },
    { key: "description", header: "What it allows", className: "hidden md:table-cell", render: (row) => row.description },
    { key: "roles", header: "Roles", sortable: true, align: "right", className: "tabular-nums", render: (row) => row.roles.length },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-16",
      render: (row) => (
        <IconLink href={`/permissions/${row.id}`} label={`View ${humanize(row.name)}`} icon={Eye} className="size-9" />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        icon={KeyRound}
        title="Permissions"
        subtitle="The fixed list of things a role can allow. It is part of the application, so it cannot be added to or edited here."
      />

      <DataTable
        label="Permissions"
        columns={columns}
        rowKey={(row) => row.id}
        rowHref={(row) => `/permissions/${row.id}`}
        loading={loading}
        error={error}
        onRetry={load}
        {...table}
        searchPlaceholder="Search permissions"
        filters={
          <Select
            label="Filter by module"
            icon={Boxes}
            value={module}
            onChange={(e) => {
              setModule(e.target.value);
              resetPage();
            }}
            className="w-48"
          >
            <option value="">All modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {humanize(m)}
              </option>
            ))}
          </Select>
        }
        filtered={!!(table.search || module)}
        onClearFilters={() => {
          resetSearch();
          setModule("");
        }}
        onExport={exportAll}
        emptyTitle="No permissions found"
        emptyHint="Run the seed script on the server to load the catalog."
      />
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_ROLES}>
      <PermissionsPage />
    </RequirePermission>
  );
}
