"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Armchair, Ban, Banknote, Bike, CalendarClock, CircleCheck, ClipboardList, Clock, Link2, MapPin, Pencil, Phone, QrCode, ReceiptText, Ruler, Store, Trash2, UsersRound } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { BranchForm } from "@/components/branches/BranchForm";
import { BranchModes, BranchStateBadge } from "@/components/branches/BranchBits";
import { MapView } from "@/components/map/MapView";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader, Detail } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { useRecordActions } from "@/components/ui/useRecordActions";
import { api, errorMessage } from "@/lib/api";
import type { AdminBranch } from "@/lib/admin";
import { formatDateTime, formatMoney } from "@/lib/format";
import { WEEKDAYS, stateInWords } from "@/lib/hours";
import { P } from "@/lib/permissions";

function BranchPage({ id }: { id: string }) {
  const router = useRouter();
  const { can } = useAuth();
  const canManage = can(P.MANAGE_BRANCHES);
  const [branch, setBranch] = useState<AdminBranch | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ branch: AdminBranch }>(`/admin/branches/${id}`);
      setBranch(r.branch);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const actions = useRecordActions(load);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!branch) return <DetailSkeleton label="Loading the branch" />;

  const path = `/admin/branches/${branch.id}`;
  const stats = [
    { icon: ReceiptText, label: "Orders in progress", value: branch.openOrders },
    { icon: Armchair, label: "Tables", value: branch.tableCount },
    { icon: UsersRound, label: "Staff", value: branch.staffCount },
  ];

  return (
    <>
      <PageHeader
        icon={Store}
        title={branch.name}
        subtitle={branch.state && branch.isActive ? stateInWords(branch.state) : "Inactive: customers do not see it"}
        back={{ href: "/branches", label: "Branches" }}
        actions={
          canManage && (
            <>
              {branch.isActive ? (
                <Button variant="secondary" icon={Ban} onClick={() => actions.deactivate(branch.name, path, { deactivate: "Customers stop seeing it and its QR codes stop taking orders. Orders in progress go on." })}>
                  Deactivate
                </Button>
              ) : (
                <Button variant="secondary" icon={CircleCheck} onClick={() => actions.activate(branch.name, path, { activate: "Customers see it again and can order there in its opening hours." })}>
                  Activate
                </Button>
              )}
              <Button variant="dangerOutline" icon={Trash2} onClick={() => actions.remove(branch.name, path, { remove: "It leaves every list. Its past orders stay. It can be restored." }, () => router.push("/branches"))}>
                Delete
              </Button>
              <Button icon={Pencil} onClick={() => setEditing(true)}>
                Edit
              </Button>
            </>
          )
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden">
            {branch.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={branch.photoUrl} alt="" className="aspect-[3/1] w-full object-cover" />
            )}
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <BranchStateBadge branch={branch} />
                <BranchModes branch={branch} />
              </div>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <Detail icon={MapPin} label="Address">
                  {branch.address ?? "Not set"}
                </Detail>
                <Detail icon={Phone} label="Phone">
                  {branch.phone ?? "Not set"}
                </Detail>
                <Detail icon={Link2} label="Web address">
                  /b/{branch.slug}
                </Detail>
                <Detail icon={Clock} label="Usual preparation">
                  {branch.prepMinutes} minutes
                </Detail>
                {branch.delivery && (
                  <>
                    <Detail icon={Ruler} label="Delivers up to">
                      {branch.deliveryRadiusKm} km
                    </Detail>
                    <Detail icon={Bike} label="Delivery fee">
                      {formatMoney(branch.deliveryFee, "RWF")}
                    </Detail>
                    <Detail icon={Banknote} label="Smallest delivery order">
                      {branch.deliveryMinOrder ? formatMoney(branch.deliveryMinOrder, "RWF") : "Any order"}
                    </Detail>
                  </>
                )}
              </dl>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="p-5 pb-4">
              <CardHeader icon={MapPin} title="On the map" />
            </div>
            {branch.latitude != null && branch.longitude != null ? (
              <MapView latitude={branch.latitude} longitude={branch.longitude} label={`${branch.name} on the map`} className="h-64" />
            ) : (
              <p className="mx-5 mb-5 rounded-panel bg-subtle p-4 text-sm text-muted">Not on the map yet{canManage ? ": edit the branch to place its pin." : "."} Delivery needs it.</p>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              {stats.map((s) => (
                <div key={s.label} className="rounded-panel bg-subtle p-3">
                  <s.icon className="mx-auto size-4 text-muted" aria-hidden />
                  <p className="mt-1 text-xl font-semibold text-ink tabular-nums">{s.value}</p>
                  <p className="text-xs text-muted">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2">
              <ButtonLink href={`/branch-menu?branch=${branch.id}`} variant="secondary" icon={ClipboardList}>
                Its menu and prices
              </ButtonLink>
              <ButtonLink href={`/tables?branch=${branch.id}`} variant="secondary" icon={QrCode}>
                Its tables and QR codes
              </ButtonLink>
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader icon={CalendarClock} title="Opening hours" />
            {branch.hours.length === 0 ? (
              <p className="mt-4 rounded-panel bg-subtle p-4 text-sm text-muted">No opening hours yet: customers can not order.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {WEEKDAYS.map((day, i) => {
                  const openings = branch.hours.filter((h) => h.weekday === i);
                  return (
                    <li key={day} className="flex justify-between gap-3 py-2">
                      <span className="text-ink-2">{day}</span>
                      <span className={openings.length ? "text-right text-ink tabular-nums" : "text-muted"}>{openings.length ? openings.map((o) => `${o.opens}–${o.closes}`).join(", ") : "Closed"}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">Added {formatDateTime(branch.createdAt)}</p>
          </Card>
        </div>
      </div>

      {canManage && <BranchForm open={editing} branchId={branch.id} onClose={() => setEditing(false)} onSaved={() => load()} />}
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAnyPermission permissions={[P.MANAGE_BRANCHES]}>
      <BranchPage id={id} />
    </RequireAnyPermission>
  );
}
