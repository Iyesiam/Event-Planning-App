"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CircleDot, ListFilter } from "lucide-react";
import { DataTable } from "@/components/ui/DataTable";
import type { Column, SortState } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage, query } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { formatDateTime, formatMoney } from "@/lib/format";
import { MODE_LABEL } from "@/lib/shop";
import type { Mode } from "@/lib/shop";
import { STATUS_LOOK, doneLabel, whereLabel } from "@/lib/staffOrders";
import type { OrderList, OrderStatus, StaffOrder } from "@/lib/staffOrders";
import { OrderStatusBadge, PaymentBadge, WhereBadge } from "./OrderBits";

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Every status" },
  { value: "active", label: "Open" },
  { value: "today", label: "Placed today" },
  ...(Object.keys(STATUS_LOOK) as OrderStatus[]).map((s) => ({ value: s, label: s === "completed" ? "Done" : STATUS_LOOK[s].label })),
];

const DEFAULT_SORT: SortState = { key: "createdAt", order: "desc" };
const sortParam = (s: SortState) => (s.key === "total" ? "total" : s.order === "asc" ? "oldest" : "newest");

/** Every order of the branch (or all branches), to look one up, sort and export. */
export function OrdersTable({ branchId, showBranch }: { branchId: number | null; showBranch: boolean }) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<OrderList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const params = useMemo(() => ({ branchId: branchId ?? undefined, search, status, mode, sort: sortParam(sort) }), [branchId, search, status, mode, sort]);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await api<OrderList>(`/admin/orders${query({ ...params, page, limit: pageSize })}`);
      if (id !== requestId.current) return;
      setData(result);
      setError("");
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [params, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setPage(1), [branchId]);

  const change = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const exportAll = async () => {
    try {
      const all: StaffOrder[] = [];
      for (let p = 1; ; p++) {
        const result = await api<OrderList>(`/admin/orders${query({ ...params, page: p, limit: 100 })}`);
        all.push(...result.orders);
        if (p >= result.pages || p >= 50) break;
      }
      downloadCsv(
        "orders",
        [
          { header: "Reference", value: (o) => o.reference },
          { header: "Branch", value: (o) => o.branchName },
          { header: "Placed", value: (o) => formatDateTime(o.createdAt) },
          { header: "How", value: (o) => whereLabel(o) },
          { header: "Customer", value: (o) => o.customerName },
          { header: "Phone", value: (o) => o.customerPhone },
          { header: "Items", value: (o) => o.items.map((i) => `${i.quantity} x ${i.name}${i.optionsText ? ` (${i.optionsText})` : ""}`).join("; ") },
          { header: "Total (RWF)", value: (o) => o.total },
          { header: "Status", value: (o) => (o.status === "completed" ? doneLabel(o.mode) : STATUS_LOOK[o.status].label) },
          { header: "Payment", value: (o) => o.paymentStatus },
        ],
        all,
      );
      toast.success(`Exported ${all.length} order${all.length === 1 ? "" : "s"}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const columns: Column<StaffOrder>[] = [
    {
      key: "reference",
      header: "Order",
      render: (o) => (
        <div className="min-w-0">
          <Link href={`/board/${o.id}`} className="font-mono font-semibold text-ink hover:text-brand-strong">
            {o.reference}
          </Link>
          <p className="truncate text-xs text-muted">
            {o.customerName ?? "Guest"}
            {showBranch && ` · ${o.branchName}`}
          </p>
        </div>
      ),
    },
    { key: "where", header: "How", className: "hidden md:table-cell", render: (o) => <WhereBadge order={o} /> },
    {
      key: "items",
      header: "Items",
      className: "hidden xl:table-cell",
      render: (o) => <span className="line-clamp-1 max-w-72 text-sm text-ink-2">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</span>,
    },
    { key: "total", header: "Total", sortable: true, align: "right", render: (o) => <span className="font-semibold tabular-nums">{formatMoney(o.total, "RWF")}</span> },
    { key: "status", header: "Status", render: (o) => <OrderStatusBadge status={o.status} mode={o.mode} /> },
    { key: "payment", header: "Payment", className: "hidden lg:table-cell", render: (o) => <PaymentBadge order={o} /> },
    { key: "createdAt", header: "Placed", sortable: true, className: "hidden sm:table-cell", render: (o) => <span className="text-sm whitespace-nowrap text-ink-2">{formatDateTime(o.createdAt)}</span> },
  ];

  return (
    <DataTable
      label="Orders"
      columns={columns}
      rows={data?.orders ?? []}
      rowKey={(o) => o.id}
      rowHref={(o) => `/board/${o.id}`}
      loading={loading}
      error={error}
      onRetry={load}
      search={search}
      onSearch={change(setSearch)}
      searchPlaceholder="Reference, name, phone or table"
      filters={
        <>
          <Select label="Status" icon={CircleDot} value={status} onChange={(e) => change(setStatus)(e.target.value)} className="min-w-40">
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
          <Select label="How" icon={ListFilter} value={mode} onChange={(e) => change(setMode)(e.target.value)} className="min-w-36">
            <option value="">Every way</option>
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <option key={m} value={m}>
                {MODE_LABEL[m]}
              </option>
            ))}
          </Select>
        </>
      }
      filtered={!!(search || status || mode)}
      onClearFilters={() => {
        setSearch("");
        setStatus("");
        setMode("");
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
      emptyTitle={search || status || mode ? "No orders match" : "No orders yet"}
      emptyHint={search || status || mode ? "Try another search or clear the filters." : "Orders appear here as customers place them."}
    />
  );
}

