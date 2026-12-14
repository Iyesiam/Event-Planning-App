"use client";

import { useCallback, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Ban,
  Bike,
  Check,
  CheckCheck,
  ChefHat,
  Clock,
  CloudOff,
  CreditCard,
  LinkIcon,
  MapPin,
  MessagesSquare,
  Navigation,
  PartyPopper,
  Phone,
  ReceiptText,
  RotateCw,
  Search,
  Send,
  Share2,
  ShoppingBag,
  Store,
  TriangleAlert,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Note } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/Confirm";
import { IconCircle } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { timeInWords } from "@/lib/hours";
import { rememberOrder } from "@/lib/myOrders";
import { MODE_LABEL } from "@/lib/shop";
import type { CustomerOrder, OrderPage } from "@/lib/shop";
import { usePolling } from "@/lib/usePolling";
import { MODE_ICON } from "./BranchBits";
import { Price } from "./Currency";

type Tone = "warning" | "brand" | "success" | "subtle";

/** How each stage looks: amber while waiting for the branch, the accent while it is made, green when ready or done. */
const LOOK: Record<string, { tone: Tone; icon: LucideIcon }> = {
  placed: { tone: "warning", icon: Clock },
  accepted: { tone: "brand", icon: Check },
  preparing: { tone: "brand", icon: ChefHat },
  ready: { tone: "success", icon: ShoppingBag },
  on_the_way: { tone: "brand", icon: Bike },
  completed: { tone: "success", icon: CheckCheck },
  cancelled: { tone: "subtle", icon: Ban },
};
const TONE_BOX: Record<Tone, string> = {
  warning: "bg-warning-soft text-warning",
  brand: "bg-brand-soft text-brand-strong",
  success: "bg-success-soft text-success",
  subtle: "bg-subtle text-ink-2",
};
const TONE_DOT: Record<Tone, string> = { warning: "bg-warning", brand: "bg-brand", success: "bg-success", subtle: "bg-faint" };

const PAY_WORDS = { counter: "Pay at the counter", on_delivery: "Pay the rider" } as const;

function Section({ title, icon, children, className }: { title: string; icon: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("animate-rise rounded-card bg-surface p-4 shadow-card sm:p-5", className)}>
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink">
        <IconCircle icon={icon} size="md" tone="subtle" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** When it should be ready, in words: the time asked for, the branch's estimate, or nothing yet. */
function whenWords(order: CustomerOrder) {
  if (order.finished) return null;
  const at = order.estimatedReadyAt ?? order.scheduledFor;
  if (!at) return order.status === "placed" ? "The branch gives a time when it accepts it" : null;
  const time = timeInWords(at);
  if (order.mode === "delivery") return `Expected around ${time}`;
  if (order.mode === "pickup") return `Ready to collect around ${time}`;
  return `At your table around ${time}`;
}

function StatusCard({ order, checkedAt, offline, onShare }: { order: CustomerOrder; checkedAt: number | null; offline: boolean; onShare: () => void }) {
  const look = LOOK[order.status] ?? LOOK.placed;
  const current = order.steps.findIndex((s) => !s.done);
  const when = whenWords(order);
  return (
    <section className="animate-rise overflow-hidden rounded-card bg-surface shadow-card">
      <div className="flex items-center gap-3 p-4">
        <IconCircle icon={MODE_ICON[order.mode]} size="2xl" tone="brand" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold text-ink">{order.branch.name}</p>
          <p className="text-[13px] text-muted">
            <span className="font-semibold tracking-wide text-ink-2 tabular-nums">{order.reference}</span> · {order.tableLabel ?? MODE_LABEL[order.mode]}
          </p>
        </div>
        <button type="button" onClick={onShare} aria-label="Share or save this page's link" className="flex size-11 items-center justify-center rounded-full bg-subtle text-ink active:scale-95">
          <Share2 className="size-[18px]" aria-hidden />
        </button>
      </div>

      <div className={cn("mx-4 flex items-center gap-3 rounded-panel p-3.5", TONE_BOX[look.tone])} role="status" aria-live="polite">
        <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-current/15">
          {!order.finished && <span className={cn("absolute inset-0 animate-[hd-ping_1.8s_ease-out_infinite] rounded-full", TONE_DOT[look.tone])} aria-hidden />}
          <look.icon className="relative size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-snug font-semibold">{order.statusLabel}</span>
          {when && <span className="mt-0.5 block text-[13px] font-medium opacity-90">{when}</span>}
          {order.status === "cancelled" && order.cancelReason && <span className="mt-0.5 block text-[13px] font-medium opacity-90">{order.cancelReason}</span>}
        </span>
      </div>

      {order.status !== "cancelled" && (
        <ol className="px-4 pt-4 pb-1">
          {order.steps.map((s, i) => {
            const now = i === current;
            const last = i === order.steps.length - 1;
            return (
              <li key={s.key} className="relative flex gap-3 pb-4">
                {!last && <span className={cn("absolute top-8 bottom-0 left-[15px] w-0.5 rounded-full", s.done ? "bg-success" : "bg-line")} aria-hidden />}
                <span className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-full", s.done ? "bg-success text-white" : now ? "bg-brand-soft text-brand-strong ring-2 ring-brand" : "bg-subtle text-faint")}>
                  {s.done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <span className={cn("size-2 rounded-full", now ? "animate-pulse bg-brand" : "bg-current")} />}
                </span>
                <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2 pt-1">
                  <span className={cn("text-[15px]", s.done || now ? "font-semibold text-ink" : "text-muted")}>
                    {s.label}
                    {now && <span className="sr-only"> (now)</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted tabular-nums">{s.at ? timeInWords(s.at) : now ? "next" : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <p className="flex items-center gap-1.5 border-t border-line px-4 py-2.5 text-xs text-muted">
        {offline ? (
          <>
            <CloudOff className="size-3.5 text-warning" aria-hidden /> No connection: showing what was known
          </>
        ) : order.finished ? (
          "This order is finished."
        ) : (
          <>
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-[hd-ping_1.8s_ease-out_infinite] rounded-full bg-success" aria-hidden />
              <span className="relative size-2 rounded-full bg-success" />
            </span>
            Updates by itself{checkedAt ? ` · checked ${timeInWords(new Date(checkedAt))}` : ""}
          </>
        )}
      </p>
    </section>
  );
}

/** Where the food goes: the table, the counter (with directions and a call), or the door (with the rider). */
function WhereCard({ order }: { order: CustomerOrder }) {
  const { branch } = order;
  return (
    <Section title={order.finished ? branch.name : order.mode === "delivery" ? "Delivery" : order.mode === "pickup" ? "Collect it at" : "Your table"} icon={order.finished ? Store : MODE_ICON[order.mode]}>
      {order.finished && <p className="text-sm text-ink-2">{order.status === "cancelled" ? "Something to ask about it?" : "Something wrong with it?"} Call the branch.</p>}
      {!order.finished && order.mode === "dine_in" && <p className="text-sm text-ink-2">{order.tableLabel} at {branch.name}. A waiter brings it to you.</p>}
      {!order.finished && order.mode === "pickup" && (
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-sm text-ink-2">
            <IconCircle icon={MapPin} size="sm" /> {branch.address ?? branch.name}
          </p>
          <p className="text-sm text-ink-2">Give the reference <span className="font-semibold tracking-wide text-ink">{order.reference}</span> at the counter.</p>
        </div>
      )}
      {!order.finished && order.mode === "delivery" && (
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-sm text-ink-2">
            <IconCircle icon={MapPin} size="sm" /> {order.deliveryAddress}
          </p>
          {order.rider ? (
            <div className="flex items-center gap-3 rounded-panel bg-subtle p-3">
              <IconCircle icon={Bike} size="xl" tone="brand" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold text-ink">{order.rider.name} is on the way</span>
                <span className="block text-xs text-muted">Your rider</span>
              </span>
              {order.rider.phone && (
                <a href={`tel:${order.rider.phone}`} aria-label={`Call ${order.rider.name}`} className="flex size-11 items-center justify-center rounded-full bg-brand text-on-brand active:scale-95">
                  <Phone className="size-4" aria-hidden />
                </a>
              )}
            </div>
          ) : (
            !order.finished && <p className="text-xs text-muted">The rider&apos;s name and phone show here once they leave.</p>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {branch.phone && (
          <a href={`tel:${branch.phone}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-subtle pr-4 pl-1.5 text-sm font-semibold text-ink active:scale-95">
            <IconCircle icon={Phone} size="md" tone="surface" /> Call {branch.name}
          </a>
        )}
        {!order.finished && order.mode === "pickup" && branch.address && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${branch.address}, Kigali`)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-subtle pr-4 pl-1.5 text-sm font-semibold text-ink active:scale-95"
          >
            <IconCircle icon={Navigation} size="md" tone="surface" /> Directions
          </a>
        )}
      </div>
    </Section>
  );
}

function ItemsCard({ order }: { order: CustomerOrder }) {
  const paid = order.paymentStatus === "paid";
  return (
    <Section title="What you ordered" icon={ReceiptText}>
      <ul className="divide-y divide-line">
        {order.items.map((item, i) => (
          <li key={i} className="flex gap-3 py-2.5 text-sm">
            <span className="font-semibold text-ink tabular-nums">{item.quantity}×</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">{item.name}</span>
              {item.optionsText && <span className="block text-xs text-muted">{item.optionsText}</span>}
              {item.note && <span className="block text-xs text-muted italic">“{item.note}”</span>}
            </span>
            <Price amount={item.lineTotal} className="font-medium text-ink tabular-nums" />
          </li>
        ))}
      </ul>
      {order.note && <p className="mt-2 rounded-panel bg-subtle p-3 text-sm text-ink-2">Your note: “{order.note}”</p>}
      <div className="mt-3 space-y-2 rounded-panel bg-subtle p-3.5 text-sm">
        {order.deliveryFee > 0 && (
          <>
            <p className="flex justify-between text-ink-2">
              <span>Food</span> <Price amount={order.subtotal} className="font-medium text-ink tabular-nums" />
            </p>
            <p className="flex justify-between text-ink-2">
              <span>Delivery</span> <Price amount={order.deliveryFee} className="font-medium text-ink tabular-nums" />
            </p>
          </>
        )}
        <p className="flex items-baseline justify-between text-base font-semibold text-ink">
          <span>Total</span> <Price amount={order.total} charged className="text-right tabular-nums" />
        </p>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {paid ? (
          <Badge icon={Check} tone="success">
            Paid
          </Badge>
        ) : order.paymentStatus === "refunded" ? (
          <Badge icon={RotateCw}>Refunded</Badge>
        ) : (
          <Badge icon={CreditCard} tone={order.status === "cancelled" ? "neutral" : "warning"}>
            {order.status === "cancelled" ? "Nothing to pay" : PAY_WORDS[order.paymentMethod]}
          </Badge>
        )}
      </div>
    </Section>
  );
}

function MessagesCard({ page, orderKey, onChange }: { page: OrderPage; orderKey: string; onChange: (p: OrderPage) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await api<OrderPage>(`/public/orders/${orderKey}/messages`, { method: "POST", body: { comment: text.trim() } }));
      setText("");
      requestAnimationFrame(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 0 ? "No connection. Your message is still here: send it again." : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={`Messages with ${page.order.branch.name}`} icon={MessagesSquare}>
      {page.messages.length === 0 ? (
        <p className="text-sm text-muted">No messages. If the branch needs anything, it shows here{page.order.finished ? "." : ", and you can write to them below."}</p>
      ) : (
        <ul className="space-y-3">
          {page.messages.map((m) => (
            <li key={m.id} className={cn("flex flex-col", m.mine ? "items-end" : "items-start")}>
              {!m.mine && (
                <span className="mb-1 flex items-center gap-1.5 pl-1 text-xs font-semibold text-ink-2">
                  <IconCircle icon={Store} size="xs" tone="brand" /> {m.author}
                </span>
              )}
              <p className={cn("max-w-[85%] rounded-[20px] px-3.5 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-line", m.mine ? "rounded-br-md bg-brand text-on-brand" : "rounded-bl-md bg-subtle text-ink")}>{m.comment}</p>
              <span className="mt-1 px-1 text-[11px] text-muted">{timeInWords(m.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <div ref={end} />
      {!page.order.finished && (
        <form onSubmit={send} className="mt-3 space-y-2">
          {error && (
            <Note icon={TriangleAlert} tone="danger">
              {error}
            </Note>
          )}
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="sv-message">
              Message to the branch
            </label>
            <textarea
              id="sv-message"
              rows={1}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Can I add a soda?"
              className="min-h-12 flex-1 resize-none rounded-[24px] border border-line bg-surface px-4 py-3 text-base leading-snug text-ink placeholder:text-faint focus:border-brand focus:outline-none"
            />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop active:scale-95 disabled:opacity-40 disabled:shadow-none">
              {busy ? <RotateCw className="size-5 animate-spin" aria-hidden /> : <Send className="size-5" aria-hidden />}
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}

function FollowSkeleton() {
  return (
    <div role="status" aria-label="Loading your order…" className="animate-fade space-y-4">
      <div className="rounded-card bg-surface p-4 shadow-card">
        <div className="flex items-center gap-3">
          <Bone className="size-12" />
          <div className="flex-1 space-y-2">
            <Bone className="h-4 w-36" />
            <Bone className="h-3 w-48" />
          </div>
        </div>
        <div className="hd-skeleton mt-4 h-16 rounded-panel" />
        <div className="mt-4 space-y-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Bone className="size-8" />
              <Bone className="h-3.5 w-40" />
            </div>
          ))}
        </div>
      </div>
      <div className="hd-skeleton h-40 rounded-card" />
    </div>
  );
}

/**
 * An order as its customer follows it, opened by its private link: where it
 * stands and when it should be ready, where it goes, what was ordered and
 * how it is paid, and a conversation with the branch. It checks for news by
 * itself while open; it can be cancelled until the branch accepts it.
 */
export function FollowOrder({ orderKey, isNew }: { orderKey: string; isNew: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [page, setPage] = useState<OrderPage | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);

  const take = useCallback(
    (p: OrderPage) => {
      setPage(p);
      setError(null);
      setCheckedAt(Date.now());
      // opened here: it is in this phone's list from now on
      const o = p.order;
      rememberOrder({ key: orderKey, reference: o.reference, branchName: o.branch.name, mode: o.mode, total: o.total, createdAt: o.createdAt });
    },
    [orderKey],
  );

  const load = useCallback(async () => {
    try {
      take(await api<OrderPage>(`/public/orders/${orderKey}`));
    } catch (err) {
      setError({ status: err instanceof ApiError ? err.status : 0, message: errorMessage(err) });
    }
  }, [orderKey, take]);

  const gone = error?.status === 404;
  // news arrives while the page is open; a finished order or a wrong link has none
  usePolling(load, 10_000, !gone && !page?.order.finished);

  const share = async () => {
    if (!page) return;
    const title = `Order ${page.order.reference}`;
    try {
      if (navigator.share) return void (await navigator.share({ title, text: title, url: window.location.origin + window.location.pathname }));
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      toast.success("Link copied. Keep it to follow your order.");
    } catch {
      /* the person closed the share sheet */
    }
  };

  const cancel = () =>
    confirm({
      title: "Cancel this order?",
      message: "The branch has not started it yet. Nothing is charged.",
      confirmLabel: "Cancel the order",
      cancelLabel: "Keep it",
      tone: "danger",
      icon: Ban,
      input: { label: "Why (optional)", placeholder: "e.g. ordered by mistake" },
      action: async (reason) => take(await api<OrderPage>(`/public/orders/${orderKey}/cancel`, { method: "POST", body: { reason } })),
    });

  if (gone) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-16 text-center">
        <IconCircle icon={LinkIcon} size="2xl" />
        <h1 className="mt-4 text-xl font-semibold text-ink">This link does not open an order</h1>
        <p className="mt-1.5 text-[15px] text-muted">Check that the whole link was copied, or find the order with its reference and your phone number.</p>
        <div className="mt-6 w-full space-y-2.5">
          <Link href="/track" className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-on-brand">
            <IconCircle icon={Search} size="md" tone="inherit" /> Find my order
          </Link>
          <Link href="/order" className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-subtle font-semibold text-ink">
            <IconCircle icon={UtensilsCrossed} size="md" tone="surface" /> Order something
          </Link>
        </div>
      </div>
    );
  }

  const offline = !!page && !!error && error.status === 0;

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 pt-4 sm:pt-6">
      {!page ? (
        error ? (
          <div className="flex flex-col items-center px-4 py-16 text-center">
            <IconCircle icon={error.status === 0 ? CloudOff : TriangleAlert} size="2xl" />
            <h1 className="mt-4 text-lg font-semibold text-ink">{error.status === 0 ? "No connection" : "Your order could not be loaded"}</h1>
            <p className="mt-1 max-w-sm text-sm text-muted">{error.status === 0 ? "This page tries again by itself. Your order was sent." : error.message}</p>
          </div>
        ) : (
          <FollowSkeleton />
        )
      ) : (
        <>
          {isNew && page.order.status === "placed" && (
            <div className="flex animate-rise items-center gap-3 rounded-card bg-success-soft p-4 text-success">
              <IconCircle icon={PartyPopper} size="xl" tone="inherit" />
              <p className="text-sm font-medium">
                <span className="block text-base font-semibold">Order sent!</span>
                Keep this page: it shows every step. It is also under Orders on this phone.
              </p>
            </div>
          )}
          <StatusCard order={page.order} checkedAt={checkedAt} offline={offline} onShare={share} />
          {page.order.canCancel && (
            <button type="button" onClick={cancel} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-surface text-sm font-semibold text-danger shadow-card active:scale-[0.98]">
              <IconCircle icon={Ban} size="md" tone="danger" /> Cancel this order
            </button>
          )}
          <WhereCard order={page.order} />
          <ItemsCard order={page.order} />
          <MessagesCard page={page} orderKey={orderKey} onChange={take} />
          {page.order.finished && (
            <Link href={`/b/${page.order.branch.slug}`} className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-on-brand shadow-pop">
              <IconCircle icon={UtensilsCrossed} size="md" tone="inherit" /> Order again from {page.order.branch.name}
            </Link>
          )}
        </>
      )}
    </div>
  );
}
