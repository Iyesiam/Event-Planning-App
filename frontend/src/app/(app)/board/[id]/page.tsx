"use client";

import { use, useCallback, useEffect, useState } from "react";
import {
  Ban,
  Banknote,
  Bike,
  CalendarClock,
  Clock,
  EyeOff,
  MapPin,
  MessageSquareText,
  Navigation,
  Phone,
  ReceiptText,
  RotateCcw,
  Send,
  StickyNote,
  Store,
  Undo2,
  UserRound,
  Wallet,
} from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { MapView } from "@/components/map/MapView";
import { Age, OrderStatusBadge, PaymentBadge, WhereBadge, useNow } from "@/components/orders/OrderBits";
import { useOrderActions } from "@/components/orders/useOrderActions";
import { MODE_ICON } from "@/components/shop/BranchBits";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader, Detail } from "@/components/ui/Card";
import { SelectField } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { ToggleRow } from "@/components/ui/Toggle";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime, formatMoney } from "@/lib/format";
import { timeInWords } from "@/lib/hours";
import { P } from "@/lib/permissions";
import { FINISHED, FLOW, STATUS_LOOK, doneLabel, isLate, stepLabel } from "@/lib/staffOrders";
import type { OrderDetail, OrderStatus, OrderUpdate, StaffOrder } from "@/lib/staffOrders";

/** The order's way, each step with when it was reached (from the updates). */
function Steps({ order, updates }: { order: StaffOrder; updates: OrderUpdate[] }) {
  const flow = FLOW[order.mode];
  const reachedAt = (s: OrderStatus) => (s === "placed" ? order.createdAt : (updates.find((u) => u.toStatus === s)?.createdAt ?? null));
  const at = flow.indexOf(order.status);
  return (
    <ol className="mt-4 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {flow.map((s, i) => {
        const done = order.status !== "cancelled" && i <= at;
        const when = reachedAt(s);
        const Icon = STATUS_LOOK[s].icon;
        return (
          <li key={s} className={cn("flex items-center gap-2.5 rounded-panel border p-2.5 sm:flex-col sm:items-start", done ? "border-transparent bg-subtle" : "border-dashed border-line")}>
            <IconCircle icon={Icon} size="lg" tone={done ? (i === at && !FINISHED.includes(order.status) ? "brand" : "success") : "subtle"} />
            <div className="min-w-0">
              <p className={cn("text-sm font-semibold", done ? "text-ink" : "text-muted")}>{s === "completed" ? doneLabel(order.mode) : STATUS_LOOK[s].label}</p>
              <p className="text-xs text-muted tabular-nums">{when && done ? timeInWords(when) : "—"}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** One entry of the order's history: a step, a note among staff, a message from or to the customer. */
function UpdateRow({ u, mode }: { u: OrderUpdate; mode: StaffOrder["mode"] }) {
  const step = u.toStatus && u.toStatus !== "placed" ? (u.toStatus === "completed" ? doneLabel(mode) : STATUS_LOOK[u.toStatus].label) : null;
  const icon = u.toStatus ? STATUS_LOOK[u.toStatus].icon : u.fromCustomer ? UserRound : u.internal ? StickyNote : Send;
  const who = u.fromCustomer ? "Customer" : (u.authorName ?? "Servia");
  return (
    <li className="flex gap-3 py-3">
      <IconCircle icon={icon} size="lg" tone={u.fromCustomer ? "brand" : u.toStatus === "cancelled" ? "danger" : "subtle"} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-semibold text-ink">{who}</span>
          {u.toStatus === "placed" && <span className="text-muted">placed the order</span>}
          {step && <span className="text-muted">{u.toStatus === "cancelled" ? "cancelled it" : `moved it to ${step.toLowerCase()}`}</span>}
          {!u.toStatus && u.internal && <Badge icon={EyeOff}>Staff only</Badge>}
          {!u.toStatus && !u.internal && !u.fromCustomer && <Badge icon={Send} tone="brand">Sent to the customer</Badge>}
          <span className="ml-auto text-xs text-muted tabular-nums">{timeInWords(u.createdAt)}</span>
        </p>
        {u.comment && <p className={cn("mt-1 rounded-panel px-3 py-2 text-sm whitespace-pre-line", u.fromCustomer ? "bg-brand-soft text-ink" : "bg-subtle text-ink-2")}>{u.comment}</p>}
      </div>
    </li>
  );
}

/** A note among staff, or a reply the customer reads on their order's page. */
function Composer({ order, onSend }: { order: StaffOrder; onSend: (comment: string, reply: boolean) => Promise<unknown> }) {
  const [text, setText] = useState("");
  const [reply, setReply] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      await onSend(text.trim(), reply);
      setText("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2 rounded-panel border border-line p-3">
      <label className="sr-only" htmlFor="order-note">
        {reply ? "Message to the customer" : "Note for staff"}
      </label>
      <textarea
        id="order-note"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        maxLength={1000}
        placeholder={reply ? "e.g. Your order is a little late, sorry: 10 more minutes." : "e.g. Customer called: no onions."}
        className="w-full resize-none bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
      />
      {error && <p className="text-xs font-medium text-danger">{error}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <ToggleRow
          state={reply ? "on" : "off"}
          onChange={() => setReply((r) => !r)}
          label="Send to the customer"
          hint={reply ? `${order.customerName ?? "The customer"} sees it on their order's page` : "Off: only staff see it"}
          size="sm"
        />
        <Button size="sm" icon={reply ? Send : StickyNote} className="ml-auto" disabled={text.trim().length < 2} loading={busy} onClick={send}>
          {reply ? "Send" : "Add note"}
        </Button>
      </div>
    </div>
  );
}

function OrderPage({ id }: { id: string }) {
  const { can } = useAuth();
  const headOffice = can(P.MANAGE_ORDERS);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [error, setError] = useState("");
  const [riders, setRiders] = useState<{ id: number; fullName: string }[]>([]);
  const [moving, setMoving] = useState<OrderStatus | null>(null);
  const now = useNow();

  const load = useCallback(async () => {
    try {
      setDetail(await api<OrderDetail>(`/admin/orders/${id}`, { quiet: true }));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
    // the customer may write, or a colleague move it on: look again now and then
    const t = setInterval(() => document.visibilityState === "visible" && load(), 15_000);
    return () => clearInterval(t);
  }, [load]);

  const order = detail?.order;
  useEffect(() => {
    if (order?.mode !== "delivery") return;
    api<{ riders: { id: number; fullName: string }[] }>(`/admin/orders/riders?branchId=${order.branchId}`, { quiet: true })
      .then((r) => setRiders(r.riders))
      .catch(() => setRiders([]));
  }, [order?.mode, order?.branchId]);

  const actions = useOrderActions(setDetail);

  if (error && !detail) return <ErrorState message={error} onRetry={load} />;
  if (!detail || !order) return <DetailSkeleton label="Loading the order" />;

  const finished = FINISHED.includes(order.status);
  const steps = detail.nextSteps.filter((s) => s !== "cancelled");
  const primary = steps[0] ?? null;
  const canCancel = !finished && (headOffice || !["ready", "on_the_way"].includes(order.status));
  const needsRider = primary === "on_the_way" && !order.riderId;
  const late = isLate(order, now);

  const move = async (status: OrderStatus) => {
    setMoving(status);
    await actions.move(order, status);
    setMoving(null);
  };

  return (
    <>
      <PageHeader
        icon={ReceiptText}
        title={order.reference}
        subtitle={`${order.branchName} · placed ${formatDateTime(order.createdAt)}`}
        back={{ href: "/board", label: "Orders" }}
        actions={
          <>
            {canCancel && (
              <Button variant="dangerOutline" icon={Ban} onClick={() => actions.cancel(order)}>
                Cancel order
              </Button>
            )}
            {primary && (
              <Button icon={STATUS_LOOK[primary].icon} loading={moving === primary} disabled={needsRider || !!moving} onClick={() => move(primary)} title={needsRider ? "Choose the rider first" : undefined}>
                {stepLabel(primary, order.mode)}
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <Card className="p-5 sm:p-6">
            <CardHeader
              icon={STATUS_LOOK[order.status].icon}
              title={order.status === "cancelled" ? "Cancelled" : order.status === "completed" ? doneLabel(order.mode) : STATUS_LOOK[order.status].label}
              hint={
                order.status === "cancelled"
                  ? (order.cancelReason ?? undefined)
                  : order.estimatedReadyAt && !finished
                    ? `The customer was told ready around ${timeInWords(order.estimatedReadyAt)}`
                    : undefined
              }
              action={<OrderStatusBadge status={order.status} mode={order.mode} />}
            />
            <Steps order={order} updates={detail.updates} />
            {late && <p className="mt-3 text-sm font-medium text-warning">Running late: {order.status === "placed" ? "waiting to be accepted" : "past the time the customer was told"}.</p>}
            {steps.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <span className="text-xs text-muted">Or skip ahead:</span>
                {steps.slice(1).map((s) => (
                  <Button key={s} size="sm" variant="secondary" icon={STATUS_LOOK[s].icon} loading={moving === s} disabled={!!moving || (s === "on_the_way" && !order.riderId)} onClick={() => move(s)}>
                    {stepLabel(s, order.mode)}
                  </Button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader icon={ReceiptText} title="What they ordered" hint={`${order.items.reduce((n, i) => n + i.quantity, 0)} dishes`} />
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((i) => (
                <li key={i.id} className="flex gap-3 py-3">
                  <span className="w-8 shrink-0 text-base font-semibold text-ink tabular-nums">{i.quantity}×</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{i.name}</p>
                    {i.optionsText && <p className="text-sm text-ink-2">{i.optionsText}</p>}
                    {i.note && <p className="mt-0.5 text-sm text-warning">“{i.note}”</p>}
                  </div>
                  <span className="text-sm font-semibold text-ink tabular-nums">{formatMoney(i.lineTotal, "RWF")}</span>
                </li>
              ))}
            </ul>
            {order.note && (
              <p className="mt-2 flex gap-2 rounded-panel bg-warning-soft px-3 py-2.5 text-sm text-ink">
                <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /> {order.note}
              </p>
            )}
            <dl className="mt-3 space-y-1.5 rounded-panel bg-subtle p-4 text-sm">
              <div className="flex justify-between text-ink-2">
                <dt>Food</dt>
                <dd className="tabular-nums">{formatMoney(order.subtotal, "RWF")}</dd>
              </div>
              {order.mode === "delivery" && (
                <div className="flex justify-between text-ink-2">
                  <dt>Delivery</dt>
                  <dd className="tabular-nums">{order.deliveryFee ? formatMoney(order.deliveryFee, "RWF") : "Free"}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-1.5 text-base font-semibold text-ink">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatMoney(order.total, "RWF")}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader icon={MessageSquareText} title="History and messages" hint="Notes are for staff unless sent to the customer" />
            <ul className="mt-2 divide-y divide-line">
              {detail.updates.length === 0 ? (
                <li className="py-4 text-sm text-muted">Nothing yet.</li>
              ) : (
                detail.updates.map((u) => <UpdateRow key={u.id} u={u} mode={order.mode} />)
              )}
            </ul>
            <Composer order={order} onSend={(comment, reply) => actions.write(order, comment, reply)} />
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <CardHeader icon={UserRound} title="Customer" action={<WhereBadge order={order} />} />
            <dl className="mt-4 space-y-3">
              <Detail icon={UserRound} label="Name">
                {order.customerName ?? "Guest"} {order.customerId && <span className="text-xs font-normal text-muted">(has an account)</span>}
              </Detail>
              {order.customerPhone && (
                <Detail icon={Phone} label="Phone">
                  <a href={`tel:${order.customerPhone}`} className="text-brand-strong hover:underline">
                    {order.customerPhone}
                  </a>
                </Detail>
              )}
              <Detail icon={Clock} label="Placed">
                <Age iso={order.createdAt} late={late} now={now} className="text-sm" />
              </Detail>
              {order.scheduledFor && (
                <Detail icon={CalendarClock} label="Wanted for">
                  {timeInWords(order.scheduledFor)}
                </Detail>
              )}
            </dl>
          </Card>

          {order.mode === "delivery" ? (
            <Card className="p-5">
              <CardHeader icon={Bike} title="Delivery" />
              {order.deliveryLatitude !== null && order.deliveryLongitude !== null && (
                <MapView latitude={order.deliveryLatitude} longitude={order.deliveryLongitude} label="Where it goes" className="mt-4 h-44 rounded-panel" />
              )}
              <dl className="mt-4 space-y-3">
                <Detail icon={MapPin} label="Address">
                  {order.deliveryAddress ?? "On the map"}
                </Detail>
              </dl>
              {order.deliveryLatitude !== null && (
                <ButtonLink
                  href={`https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLatitude},${order.deliveryLongitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  size="sm"
                  icon={Navigation}
                  className="mt-3"
                >
                  Directions
                </ButtonLink>
              )}
              <div className="mt-4 border-t border-line pt-4">
                {finished ? (
                  <Detail icon={Bike} label="Rider">
                    {order.riderName ?? "Nobody"}
                  </Detail>
                ) : (
                  <SelectField
                    label="Rider"
                    icon={Bike}
                    value={order.riderId ?? ""}
                    onChange={(e) => actions.assignRider(order, e.target.value ? Number(e.target.value) : null)}
                    hint={riders.length ? "Staff of this branch who work orders" : "No staff at this branch can deliver yet"}
                  >
                    <option value="">Nobody yet</option>
                    {riders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName}
                      </option>
                    ))}
                  </SelectField>
                )}
              </div>
            </Card>
          ) : (
            <Card className="p-5">
              <CardHeader icon={MODE_ICON[order.mode]} title={order.mode === "dine_in" ? (order.tableLabel ?? "A table") : "Pick-up at the counter"} />
              <p className="mt-3 text-sm text-ink-2">
                {order.mode === "dine_in" ? "Serve it at the table; payment is taken at the counter." : `The customer gives the reference ${order.reference} at the counter.`}
              </p>
            </Card>
          )}

          <Card className="p-5">
            <CardHeader icon={Wallet} title="Payment" action={<PaymentBadge order={order} />} />
            <dl className="mt-4 space-y-3">
              <Detail icon={order.paymentMethod === "on_delivery" ? Bike : Store} label="How">
                {order.paymentMethod === "on_delivery" ? "Cash or MoMo to the rider" : "At the counter"}
              </Detail>
              {order.paidAt && (
                <Detail icon={Banknote} label="Taken">
                  {formatDateTime(order.paidAt)}
                  {order.paidByName && ` by ${order.paidByName}`}
                </Detail>
              )}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {order.paymentStatus === "unpaid" && order.status !== "cancelled" && (
                <Button size="sm" icon={Banknote} onClick={() => actions.pay(order, "paid")}>
                  Mark paid
                </Button>
              )}
              {order.paymentStatus === "paid" && (
                <Button size="sm" variant="secondary" icon={Undo2} onClick={() => actions.pay(order, "unpaid")}>
                  Mark unpaid
                </Button>
              )}
              {order.paymentStatus === "paid" && headOffice && (
                <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => actions.pay(order, "refunded")}>
                  Refund
                </Button>
              )}
            </div>
            {order.status === "cancelled" && order.paymentStatus === "paid" && !headOffice && <p className="mt-3 text-xs text-muted">Paid and cancelled: head office marks the refund.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAnyPermission permissions={[P.WORK_ORDERS, P.MANAGE_ORDERS]}>
      <OrderPage id={id} />
    </RequireAnyPermission>
  );
}
