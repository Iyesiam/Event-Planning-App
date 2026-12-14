"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Eye, FileClock, Globe, ListTree, Minus, Pencil, Plus, Route, Trash2, UserRound } from "lucide-react";
import { RequirePermission } from "@/components/auth/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Detail } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { DataTable } from "@/components/ui/DataTable";
import type { Column, SortState } from "@/components/ui/DataTable";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { api, errorMessage, query } from "@/lib/api";
import { formatDateTime, humanize } from "@/lib/format";
import { P } from "@/lib/permissions";

type AuditEntry = {
  id: number;
  actorId: number | null;
  actorName: string | null;
  method: string;
  route: string;
  action: string;
  targetType: string | null;
  targetId: number | null;
  details: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
};
type AuditList = { entries: AuditEntry[]; total: number; page: number; limit: number; pages: number };

// Where a logged record can be opened
const PAGES: Record<string, string> = {
  users: "/users",
  roles: "/roles",
  reports: "/reports",
  services: "/services",
  "accident-types": "/accident-types",
};

const METHOD_ICON = { POST: Plus, PUT: Pencil, PATCH: Pencil, DELETE: Trash2 } as const;

/** The request details, readable: "fullName: Aline · status: approved". */
function detailText(details: AuditEntry["details"]): string {
  if (!details) return "";
  return Object.entries(details)
    .filter(([, v]) => v !== null && v !== "" && typeof v !== "object")
    .map(([k, v]) => `${humanize(k.replace(/([A-Z])/g, "_$1").toLowerCase())}: ${String(v)}`)
    .join(" · ");
}

/** Who changed what, newest first. Written automatically for every change made by staff. */
function AuditPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [data, setData] = useState<AuditList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState<AuditEntry | null>(null);
  const sort: SortState = { key: "createdAt", order: "desc" };

  const params = useMemo(() => ({ search }), [search]);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const res = await api<AuditList>(`/admin/audit${query({ ...params, page, limit: pageSize })}`);
      if (id !== requestId.current) return;
      setData(res);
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

  const columns: Column<AuditEntry>[] = [
    { key: "createdAt", header: "When", className: "whitespace-nowrap text-xs text-muted", render: (e) => formatDateTime(e.createdAt) },
    {
      key: "actor",
      header: "Who",
      render: (e) =>
        e.actorName ? (
          <span className="flex items-center gap-2">
            <Avatar name={e.actorName} size="xs" />
            <span className="text-sm font-medium text-ink">{e.actorName}</span>
          </span>
        ) : (
          <span className="text-sm text-muted">Deleted account</span>
        ),
    },
    {
      key: "action",
      header: "What",
      render: (e) => {
        const href = e.targetType && e.targetId && PAGES[e.targetType] ? `${PAGES[e.targetType]}/${e.targetId}` : null;
        return (
          <div className="flex items-start gap-2.5">
            <IconCircle icon={METHOD_ICON[e.method as keyof typeof METHOD_ICON] ?? Minus} size="sm" tone={e.method === "DELETE" ? "danger" : "subtle"} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {e.action}
                {href && (
                  <Link href={href} className="ml-1.5 font-mono text-xs font-medium text-muted hover:text-brand-strong">
                    #{e.targetId}
                  </Link>
                )}
              </p>
              {detailText(e.details) && <p className="max-w-xl truncate text-xs text-muted">{detailText(e.details)}</p>}
            </div>
          </div>
        );
      },
    },
    { key: "ip", header: "From", className: "hidden lg:table-cell", render: (e) => <span className="font-mono text-xs text-muted">{e.ip ?? "—"}</span> },
  ];

  return (
    <>
      <PageHeader icon={FileClock} title="Audit log" subtitle="Every change made by staff, written automatically. Passwords are never recorded." />
      <DataTable
        label="Audit log"
        columns={columns}
        rows={data?.entries ?? []}
        rowKey={(e) => e.id}
        onRowClick={setOpened}
        loading={loading}
        error={error}
        onRetry={load}
        search={search}
        onSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search an action or a name"
        filtered={!!search}
        onClearFilters={() => setSearch("")}
        sort={sort}
        onSort={() => {}}
        page={page}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPage={setPage}
        onPageSize={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        emptyTitle="Nothing recorded yet"
        emptyHint="Changes made by staff appear here as they happen."
      />
      {opened && <EntryDetails entry={opened} onClose={() => setOpened(null)} />}
    </>
  );
}

/** One entry in full: everything that was sent, not just the summary line. */
function EntryDetails({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  const href = entry.targetType && entry.targetId && PAGES[entry.targetType] ? `${PAGES[entry.targetType]}/${entry.targetId}` : null;
  const fields = Object.entries(entry.details ?? {});
  return (
    <Modal open onClose={onClose} icon={FileClock} title={entry.action} description={formatDateTime(entry.createdAt)}>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail icon={UserRound} label="Who">{entry.actorName ?? "Deleted account"}</Detail>
        <Detail icon={Clock} label="When">{formatDateTime(entry.createdAt)}</Detail>
        <Detail icon={Route} label="Request">
          <span className="font-mono text-xs">{entry.method} {entry.route}</span>
        </Detail>
        <Detail icon={Globe} label="From">
          <span className="font-mono text-xs">{entry.ip ?? "—"}</span>
        </Detail>
      </dl>
      <div className="mt-5 rounded-panel bg-subtle p-4">
        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
          <IconCircle icon={ListTree} size="xs" tone="surface" /> What was sent
        </p>
        {fields.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing beyond the action itself.</p>
        ) : (
          <dl className="mt-3 space-y-2 text-sm">
            {fields.map(([key, value]) => (
              <div key={key} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3">
                <dt className="text-muted">{humanize(key.replace(/([A-Z])/g, "_$1").toLowerCase())}</dt>
                <dd className="font-medium break-words text-ink">{value === null || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {href && (
        <div className="mt-5 flex justify-end">
          <ButtonLink href={href} size="sm" variant="dark" icon={Eye}>
            Open the {humanize(entry.targetType!.replace("-", "_")).toLowerCase().replace(/s$/, "")}
          </ButtonLink>
        </div>
      )}
    </Modal>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_AUDIT_LOGS}>
      <AuditPage />
    </RequirePermission>
  );
}
