"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Ban, CircleCheck, CircleDot, ClipboardList, Eye, Pencil, Plus, QrCode, RotateCcw, Store, Trash2 } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { BranchForm } from "@/components/branches/BranchForm";
import { BranchModes, BranchStateBadge } from "@/components/branches/BranchBits";
import { ActionMenu } from "@/components/ui/ActionMenu";
import type { MenuAction } from "@/components/ui/ActionMenu";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import type { Column, SortState } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useRecordActions } from "@/components/ui/useRecordActions";
import { api, errorMessage, query } from "@/lib/api";
import type { AdminBranch, BranchList } from "@/lib/admin";
import { downloadCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";

const DEFAULT_SORT: SortState = { key: "name", order: "asc" };

function BranchThumb({ branch }: { branch: AdminBranch }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft">
      {branch.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={branch.photoUrl} alt="" className="size-full object-cover" />
      ) : (
        <Store className="size-4.5 text-brand-strong" aria-hidden />
      )}
    </span>
  );
}

function BranchesPage() {
  const { can } = useAuth();
  const canManage = can(P.MANAGE_BRANCHES);
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<BranchList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ open: boolean; id?: number }>({ open: false });

  const filterParams = useMemo(
    () => ({ search, active: status === "active" ? "true" : status === "inactive" ? "false" : undefined, deleted: status === "deleted", sort: sort.key, order: sort.order }),
    [search, status, sort],
  );
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const r = await api<BranchList>(`/admin/branches${query({ ...filterParams, page, limit: pageSize })}`);
      if (id !== requestId.current) return;
      setData(r);
      setError("");
      if (r.branches.length === 0 && r.total > 0 && page > 1) setPage(r.pages);
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filterParams, page, pageSize]);
  useEffect(() => {
    load();
  }, [load]);

  const actions = useRecordActions(load);
  const change = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const rowActions = (b: AdminBranch): MenuAction[] => {
    const path = `/admin/branches/${b.id}`;
    if (b.deletedAt) return canManage ? [{ label: "Restore", icon: RotateCcw, onSelect: () => actions.restore(b.name, path, { restore: "It comes back inactive: customers see it once you activate it." }) }] : [];
    const list: MenuAction[] = [
      { label: "View", icon: Eye, href: `/branches/${b.id}` },
      { label: "Its menu", icon: ClipboardList, href: `/branch-menu?branch=${b.id}` },
      { label: "Its tables", icon: QrCode, href: `/tables?branch=${b.id}` },
    ];
    if (!canManage) return list;
    list.push(
      { label: "Edit", icon: Pencil, onSelect: () => setForm({ open: true, id: b.id }) },
      b.isActive
        ? { label: "Deactivate", icon: Ban, onSelect: () => actions.deactivate(b.name, path, { deactivate: "Customers stop seeing it and its QR codes stop taking orders. Orders in progress go on." }) }
        : { label: "Activate", icon: CircleCheck, onSelect: () => actions.activate(b.name, path, { activate: "Customers see it again and can order there in its opening hours." }) },
      { label: "Delete", icon: Trash2, tone: "danger", separated: true, onSelect: () => actions.remove(b.name, path, { remove: "It leaves every list. Its past orders stay. It can be restored." }) },
    );
    return list;
  };

  const exportAll = async () => {
    try {
      const all: AdminBranch[] = [];
      for (let p = 1; ; p++) {
        const r = await api<BranchList>(`/admin/branches${query({ ...filterParams, page: p, limit: 100 })}`);
        all.push(...r.branches);
        if (p >= r.pages) break;
      }
      downloadCsv(
        "branches",
        [
          { header: "Branch", value: (b) => b.name },
          { header: "Address", value: (b) => b.address },
          { header: "Phone", value: (b) => b.phone },
          { header: "At the table", value: (b) => (b.dineIn ? "Yes" : "") },
          { header: "Pick-up", value: (b) => (b.pickup ? "Yes" : "") },
          { header: "Delivery", value: (b) => (b.delivery ? "Yes" : "") },
          { header: "Delivers up to (km)", value: (b) => (b.delivery ? b.deliveryRadiusKm : "") },
          { header: "Delivery fee (RWF)", value: (b) => (b.delivery ? b.deliveryFee : "") },
          { header: "Tables", value: (b) => b.tableCount },
          { header: "Staff", value: (b) => b.staffCount },
          { header: "Orders in progress", value: (b) => b.openOrders },
          { header: "Status", value: (b) => (b.deletedAt ? "Deleted" : b.isActive ? "Active" : "Inactive") },
        ],
        all,
      );
      toast.success(`Exported ${all.length} branch${all.length === 1 ? "" : "es"}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const columns: Column<AdminBranch>[] = [
    {
      key: "name",
      header: "Branch",
      sortable: true,
      render: (b) => (
        <div className="flex items-center gap-3">
          <BranchThumb branch={b} />
          <div className="min-w-0">
            {b.deletedAt ? (
              <p className="truncate font-semibold text-ink">{b.name}</p>
            ) : (
              <Link href={`/branches/${b.id}`} className="block truncate font-semibold text-ink hover:text-brand-strong">
                {b.name}
              </Link>
            )}
            <p className="truncate text-xs text-muted">{b.address ?? "No address yet"}</p>
          </div>
        </div>
      ),
    },
    { key: "modes", header: "Orders taken", className: "hidden md:table-cell", render: (b) => <BranchModes branch={b} /> },
    {
      key: "delivery",
      header: "Delivery",
      className: "hidden xl:table-cell",
      render: (b) => (b.delivery ? <span className="text-sm whitespace-nowrap tabular-nums">{`${b.deliveryRadiusKm} km · ${formatMoney(b.deliveryFee, "RWF")}`}</span> : <span className="text-faint">—</span>),
    },
    { key: "tables", header: "Tables", align: "right", className: "hidden lg:table-cell", render: (b) => <span className="tabular-nums">{b.tableCount}</span> },
    { key: "openOrders", header: "In progress", sortable: true, align: "right", className: "hidden sm:table-cell", render: (b) => <span className="tabular-nums">{b.openOrders}</span> },
    { key: "status", header: "Status", render: (b) => <BranchStateBadge branch={b} /> },
    { key: "actions", header: "", align: "right", render: (b) => <ActionMenu label={`Actions for ${b.name}`} actions={rowActions(b)} /> },
  ];

  return (
    <>
      <PageHeader
        icon={Store}
        title="Branches"
        subtitle="Where customers order: hours, ways to order, delivery"
        actions={
          canManage && (
            <Button icon={Plus} onClick={() => setForm({ open: true })}>
              Add a branch
            </Button>
          )
        }
      />
      <DataTable
        label="Branches"
        columns={columns}
        rows={data?.branches ?? []}
        rowKey={(b) => b.id}
        rowHref={(b) => (b.deletedAt ? "" : `/branches/${b.id}`)}
        loading={loading}
        error={error}
        onRetry={load}
        search={search}
        onSearch={change(setSearch)}
        searchPlaceholder="Search branches"
        filters={
          <Select label="Status" icon={CircleDot} value={status} onChange={(e) => change(setStatus)(e.target.value)} className="min-w-40">
            <option value="">Every status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="deleted">Deleted</option>
          </Select>
        }
        filtered={!!(search || status)}
        onClearFilters={() => {
          setSearch("");
          setStatus("");
          setPage(1);
        }}
        sort={sort}
        onSort={change(setSort)}
        page={page}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPage={setPage}
        onPageSize={change(setPageSize)}
        onExport={exportAll}
        emptyTitle={search || status ? "No branches match" : "No branches yet"}
        emptyHint={search || status ? "Try another search or clear the filters." : canManage ? "Add the first branch: customers choose it, then order there." : undefined}
      />
      {canManage && <BranchForm open={form.open} branchId={form.id} onClose={() => setForm({ open: false })} onSaved={() => load()} />}
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.MANAGE_BRANCHES]}>
      <BranchesPage />
    </RequireAnyPermission>
  );
}
