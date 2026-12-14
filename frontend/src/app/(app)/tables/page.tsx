"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Armchair, Ban, CircleCheck, Hash, Layers, Pencil, Plus, Printer, QrCode, RefreshCw, Store, Trash2, Users } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { BranchScopePicker } from "@/components/orders/OrderBits";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { ActionMenu } from "@/components/ui/ActionMenu";
import type { MenuAction } from "@/components/ui/ActionMenu";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ToggleRow } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { P } from "@/lib/permissions";

type Table = { id: number; label: string; seats: number | null; qrKey: string; isActive: boolean; openOrders: number };
type Tables = { message?: string; tables: Table[] };

/** The address a table's code opens: the branch's menu, ordering to that table. */
const linkOf = (qrKey: string) => `${window.location.origin}/t/${qrKey}`;

/** A table's QR code as an image, made in the browser. */
function useQr(qrKey: string) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(linkOf(qrKey), { margin: 1, width: 480, errorCorrectionLevel: "M", color: { dark: "#171614", light: "#ffffff" } })
      .then((url) => live && setSrc(url))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [qrKey]);
  return src;
}

function QrImage({ qrKey, label, className }: { qrKey: string; label: string; className?: string }) {
  const src = useQr(qrKey);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={`QR code for ${label}`} className={cn("aspect-square bg-white", className)} /> : <Bone className={cn("aspect-square", className)} />;
}

/** One table, or several at once ("Table 1" … "Table 12"). */
function TableForm({ branchId, table, open, onClose, onSaved }: { branchId: number; table: Table | null; open: boolean; onClose: () => void; onSaved: (r: Tables) => void }) {
  const [several, setSeveral] = useState(false);
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState("");
  const [active, setActive] = useState(true);
  const [count, setCount] = useState("6");
  const [prefix, setPrefix] = useState("Table");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSeveral(false);
    setLabel(table?.label ?? "");
    setSeats(table?.seats ? String(table.seats) : "");
    setActive(table?.isActive ?? true);
    setError("");
  }, [open, table]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = several ? { count: Number(count), prefix } : { label, seats: seats || null, isActive: active };
      const r = table
        ? await api<Tables>(`/admin/branches/${branchId}/tables/${table.id}`, { method: "PUT", body })
        : await api<Tables>(`/admin/branches/${branchId}/tables`, { method: "POST", body });
      onSaved(r);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} icon={Armchair} title={table ? `Edit ${table.label}` : "Add tables"} description={table ? "Its QR code stays the same." : "Each table gets its own QR code to print."} size="sm" locked={busy}>
      <form onSubmit={save} className="space-y-4">
        {!table && <ToggleRow state={several ? "on" : "off"} onChange={() => setSeveral((s) => !s)} label="Add several, numbered" hint="Table 1, Table 2… each with its own code" />}
        {several ? (
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <TextField label="Name" icon={Armchair} value={prefix} onChange={(e) => setPrefix(e.target.value)} maxLength={20} required hint={`${prefix || "Table"} 1, ${prefix || "Table"} 2…`} />
            <TextField label="How many" icon={Hash} type="number" min={1} max={100} value={count} onChange={(e) => setCount(e.target.value)} required />
          </div>
        ) : (
          <>
            <TextField label="Name" icon={Armchair} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} required placeholder="e.g. Table 7, Terrace 2" autoFocus />
            <TextField label="Seats" icon={Users} type="number" min={1} max={99} value={seats} onChange={(e) => setSeats(e.target.value)} optional />
            {table && <ToggleRow state={active ? "on" : "off"} onChange={() => setActive((a) => !a)} label="In use" hint={active ? "Its code takes orders" : "Its code says the table cannot order now"} />}
          </>
        )}
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" icon={table ? CircleCheck : Plus} loading={busy}>
            {table ? "Save" : several ? `Add ${count || ""} tables` : "Add table"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function TablesPage() {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const scope = useBranchScope();
  const canManage = can(P.MANAGE_BRANCHES);
  const [tables, setTables] = useState<Table[] | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ open: boolean; table: Table | null }>({ open: false, table: null });
  const [printing, setPrinting] = useState<Table[]>([]);

  const branchId = scope.branchId;
  const load = useCallback(async () => {
    if (!branchId) return;
    setTables(null);
    try {
      setTables((await api<Tables>(`/admin/branches/${branchId}`)).tables);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const saved = (r: Tables) => {
    setTables(r.tables);
    if (r.message) toast.success(r.message);
  };

  // print once the sheet of codes is on the page and its images are made; it goes when printing is done
  useEffect(() => {
    if (!printing.length) return;
    const done = () => setPrinting([]);
    window.addEventListener("afterprint", done);
    const t = setTimeout(() => window.print(), 600);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const actionsFor = (t: Table): MenuAction[] => {
    const list: MenuAction[] = [{ label: "Print its code", icon: Printer, onSelect: () => setPrinting([t]) }];
    if (!canManage || !branchId) return list;
    list.push(
      { label: "Edit", icon: Pencil, onSelect: () => setForm({ open: true, table: t }) },
      {
        label: "New QR code",
        icon: RefreshCw,
        onSelect: () =>
          confirm({
            title: `A new QR code for ${t.label}?`,
            message: "The printed code stops working at once: print the new one and replace it. Use this when a code was copied or damaged.",
            confirmLabel: "Make a new code",
            tone: "warning",
            icon: RefreshCw,
            action: async () => saved(await api<Tables>(`/admin/branches/${branchId}/tables/${t.id}/new-qr`, { method: "PUT" })),
          }),
      },
      {
        label: "Delete",
        icon: Trash2,
        tone: "danger",
        separated: true,
        onSelect: () =>
          confirm({
            title: `Delete ${t.label}?`,
            message: "Its QR code stops working. Past orders keep its name.",
            confirmLabel: "Delete",
            tone: "danger",
            icon: Trash2,
            action: async () => saved(await api<Tables>(`/admin/branches/${branchId}/tables/${t.id}`, { method: "DELETE" })),
          }),
      },
    );
    return list;
  };

  if (scope.noBranch) return <EmptyState icon={Store} title="You are not in a branch yet" hint="Ask head office to put you in a branch; its tables then show here." />;

  const inUse = tables?.filter((t) => t.isActive) ?? [];
  return (
    <>
      <PageHeader
        icon={QrCode}
        title="Tables and QR codes"
        subtitle={scope.branchName ? `${scope.branchName}: customers scan a table's code to order to it` : "Choose a branch"}
        actions={
          <>
            <BranchScopePicker headOffice={scope.headOffice} branches={scope.branches} branchId={branchId} branchName={scope.branchName} onChange={scope.setBranchId} />
            {branchId && inUse.length > 0 && (
              <Button variant="secondary" icon={Printer} onClick={() => setPrinting(inUse)}>
                Print all codes
              </Button>
            )}
            {branchId && canManage && (
              <Button icon={Plus} onClick={() => setForm({ open: true, table: null })}>
                Add tables
              </Button>
            )}
          </>
        }
      />

      {!branchId ? (
        <EmptyState icon={Store} title="Choose a branch" hint="Each branch has its own tables and codes." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !tables ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-80 rounded-card" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          icon={Armchair}
          title="No tables yet"
          hint={canManage ? "Add the branch's tables: each gets a QR code to print and stick on it." : "Head office adds the tables and their codes."}
          action={
            canManage ? (
              <Button icon={Plus} onClick={() => setForm({ open: true, table: null })}>
                Add tables
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="hd-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tables.map((t) => (
            <li key={t.id} className={cn("flex flex-col rounded-card bg-surface p-4 shadow-card", !t.isActive && "opacity-70")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-ink">{t.label}</p>
                  <p className="text-xs text-muted">{t.seats ? `${t.seats} seats` : "Seats not set"}</p>
                </div>
                <ActionMenu label={`Actions for ${t.label}`} actions={actionsFor(t)} />
              </div>
              <QrImage qrKey={t.qrKey} label={t.label} className="mx-auto mt-3 w-full max-w-48 rounded-panel border border-line p-2" />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.isActive ? <Badge icon={CircleCheck} tone="success">In use</Badge> : <Badge icon={Ban}>Not in use</Badge>}
                {t.openOrders > 0 && (
                  <Badge icon={Layers} tone="brand">
                    {t.openOrders} open order{t.openOrders === 1 ? "" : "s"}
                  </Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {branchId && <TableForm branchId={branchId} table={form.table} open={form.open} onClose={() => setForm({ open: false, table: null })} onSaved={saved} />}

      {/* what prints: one card per table, two to a page row */}
      {printing.length > 0 &&
        createPortal(
        <div className="qr-sheet" aria-hidden>
          {printing.map((t) => (
            <div key={t.id} className="qr-card">
              <p style={{ fontSize: "11pt", letterSpacing: "0.08em", textTransform: "uppercase" }}>{scope.branchName}</p>
              <p style={{ fontSize: "26pt", fontWeight: 600, margin: "2mm 0 4mm" }}>{t.label}</p>
              <QrImage qrKey={t.qrKey} label={t.label} className="mx-auto w-[60mm]" />
              <p style={{ fontSize: "14pt", fontWeight: 600, marginTop: "4mm" }}>Scan to see the menu and order</p>
              <p style={{ fontSize: "9pt", marginTop: "1mm" }}>Your order comes to this table · Servia</p>
            </div>
          ))}
        </div>,
          document.body,
        )}
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.WORK_ORDERS, P.MANAGE_ORDERS, P.MANAGE_BRANCHES]}>
      <TablesPage />
    </RequireAnyPermission>
  );
}
