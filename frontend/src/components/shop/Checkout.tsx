"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Clock, CreditCard, MapPin, Pencil, Phone, Send, ShoppingBag, TriangleAlert, UserRound, UtensilsCrossed, Zap } from "lucide-react";
import { MapPicker } from "@/components/map/MapPicker";
import { Card, CardHeader, Note } from "@/components/ui/Card";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { laterSlots, timeInWords } from "@/lib/hours";
import { locate, placeName } from "@/lib/map";
import type { Fix } from "@/lib/map";
import { rememberOrder } from "@/lib/myOrders";
import { MODE_LABEL } from "@/lib/shop";
import type { Mode, OrderPage, PublicBranch } from "@/lib/shop";
import { MODE_ICON, StateBadge } from "./BranchBits";
import { useCart } from "./Cart";
import { Price } from "./Currency";
import { useSignedIn } from "./useSignedIn";

type Point = { latitude: number; longitude: number };

const PAY_WORDS: Record<Mode, string> = {
  dine_in: "Pay your waiter or at the counter, when you are done.",
  pickup: "Pay at the counter when you collect it.",
  delivery: "Pay the rider when it arrives.",
};

/** A choice as a big tappable row: an icon in its circle, the words, a check when chosen. */
function ChoiceRow({ on, icon: Icon, title, hint, onClick }: { on: boolean; icon: typeof Clock; title: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn("flex min-h-14 w-full items-center gap-3 rounded-panel border p-3 text-left transition-colors", on ? "border-brand bg-brand-soft" : "border-line hover:border-faint")}
    >
      <IconCircle icon={Icon} size="lg" tone={on ? "brand" : "subtle"} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{title}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      {on && <Check className="size-5 text-brand-strong" strokeWidth={3} aria-hidden />}
    </button>
  );
}

/**
 * Checkout: how the order is served (the table, pick-up now or later, or
 * delivery to a pin on the map), who it is for, a note, and the summary with
 * what is charged. Each part is a card; on phones the send button stays in
 * reach at the bottom. The server checks everything again and prices it.
 */
export function Checkout() {
  const router = useRouter();
  const cart = useCart();
  const user = useSignedIn();
  const [branch, setBranch] = useState<PublicBranch | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [when, setWhen] = useState<"now" | string>("now");
  const [form, setForm] = useState({ name: "", phone: "", address: "", note: "", website: "" });
  const [point, setPoint] = useState<Point | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [locating, setLocating] = useState(false);
  const [placeGuess, setPlaceGuess] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filled = useRef(false);
  const geocode = useRef<AbortController | null>(null);

  // the branch, fresh: open now or not, and its delivery terms
  useEffect(() => {
    if (!cart.ready || !cart.branch) return;
    const path = cart.table ? `/public/tables/${cart.table.key}` : `/public/branches/${cart.branch.slug}`;
    api<{ branch: PublicBranch }>(path)
      .then((r) => setBranch(r.branch))
      .catch((err) => setLoadError(errorMessage(err)));
  }, [cart.ready, cart.branch, cart.table]);

  // a signed-in customer's name and phone, once
  useEffect(() => {
    if (!user || filled.current) return;
    filled.current = true;
    setForm((f) => ({ ...f, name: f.name || user.fullName, phone: f.phone || (user.phone ?? "") }));
  }, [user]);

  const slots = useMemo(() => (branch ? laterSlots(branch.hours) : []), [branch]);
  const mustLater = !!branch && !branch.state.acceptingOrders && cart.mode !== "dine_in";
  useEffect(() => {
    if (mustLater && when === "now" && slots.length) setWhen(slots[0].toISOString());
  }, [mustLater, when, slots]);

  const describe = useCallback((p: Point) => {
    geocode.current?.abort();
    const c = new AbortController();
    geocode.current = c;
    placeName(p.latitude, p.longitude, c.signal).then((words) => {
      if (c.signal.aborted) return;
      setPlaceGuess(words);
      setForm((f) => (f.address ? f : { ...f, address: words ?? "" }));
    });
  }, []);

  const findMe = () => {
    setLocating(true);
    locate()
      .then((f) => {
        setFix(f);
        setPoint({ latitude: f.latitude, longitude: f.longitude });
        describe(f);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLocating(false));
  };

  if (!cart.ready) return <CheckoutSkeleton />;

  if (!cart.branch || cart.lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-16 text-center">
        <IconCircle icon={ShoppingBag} size="2xl" />
        <h1 className="mt-4 text-xl font-semibold text-ink">Your cart is empty</h1>
        <p className="mt-1.5 text-[15px] text-muted">Choose dishes from a menu first.</p>
        <Link href={cart.table ? `/t/${cart.table.key}` : cart.branch ? `/b/${cart.branch.slug}` : "/order"} className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand pr-5 pl-1.5 font-semibold text-on-brand">
          <IconCircle icon={UtensilsCrossed} size="md" tone="inherit" /> {cart.branch ? `Back to ${cart.branch.name}'s menu` : "See the branches"}
        </Link>
      </div>
    );
  }

  const mode = cart.mode;
  const fee = mode === "delivery" ? (branch?.delivery?.fee ?? 0) : 0;
  const short = mode === "delivery" && branch?.delivery ? Math.max(0, branch.delivery.minOrder - cart.subtotal) : 0;
  const needContact = mode !== "dine_in";
  const ready =
    !!branch &&
    !sending &&
    short === 0 &&
    (!needContact || (form.name.trim().length > 0 && form.phone.replace(/\D/g, "").length >= 7)) &&
    (mode !== "delivery" || (point && form.address.trim().length >= 3)) &&
    (mode === "dine_in" ? branch.state.acceptingOrders : when !== "now" || branch.state.acceptingOrders);

  // why the button is off, in words, so nobody wonders
  const why = !branch
    ? null
    : mode === "dine_in" && !branch.state.acceptingOrders
      ? null
      : mode !== "dine_in" && when === "now" && !branch.state.acceptingOrders
        ? "Choose a later time: the branch is closed now."
        : needContact && !form.name.trim()
          ? "Add your name to order."
          : needContact && form.phone.replace(/\D/g, "").length < 7
            ? "Add your phone number to order."
            : mode === "delivery" && !point
              ? "Put the pin on your door on the map."
              : mode === "delivery" && form.address.trim().length < 3
                ? "Add the address and directions."
                : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !branch) return;
    setSending(true);
    setError(null);
    try {
      const page = await api<OrderPage>("/public/orders", {
        method: "POST",
        body: {
          mode,
          branchId: branch.id,
          tableKey: cart.table?.key,
          items: cart.lines.map((l) => ({ dishId: l.dishId, quantity: l.quantity, choiceIds: l.choiceIds, note: l.note })),
          name: form.name,
          phone: form.phone,
          note: form.note,
          website: form.website,
          scheduledFor: mode !== "dine_in" && when !== "now" ? when : undefined,
          ...(mode === "delivery" && point ? { address: form.address, latitude: point.latitude, longitude: point.longitude } : {}),
        },
      });
      rememberOrder({ key: page.key, reference: page.order.reference, branchName: page.order.branch.name, mode, total: page.order.total, createdAt: page.order.createdAt });
      cart.clear();
      router.push(`/o/${page.key}?new=1`);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 0 ? "No connection. Your order is still here: send it again when you are back online." : errorMessage(err));
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-[1100px] px-4 pt-4 sm:px-6 sm:pt-6">
      <Link href={cart.table ? `/t/${cart.table.key}` : `/b/${cart.branch.slug}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-surface pr-4 pl-1.5 text-sm font-semibold text-ink-2 shadow-card">
        <IconCircle icon={ArrowLeft} size="sm" /> Back to the menu
      </Link>
      <h1 className="mt-4 animate-rise text-[clamp(1.6rem,3.5vw,2.2rem)] leading-tight font-semibold tracking-tight text-ink">Checkout</h1>

      {loadError && (
        <Note icon={TriangleAlert} tone="danger" className="mt-4">
          {loadError}
        </Note>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="space-y-4">
          {/* how it is served */}
          <Card className="p-5 sm:p-6">
            <CardHeader icon={MODE_ICON[mode]} title={cart.table ? `At ${cart.table.label}` : "How do you want it?"} hint={branch ? `${branch.name}` : undefined} />
            {branch && (
              <div className="mt-3">
                <StateBadge state={branch.state} />
              </div>
            )}
            <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="How">
              {cart.table ? (
                <ChoiceRow on icon={MODE_ICON.dine_in} title={`Served at ${cart.table.label}`} hint="Scanned from the table's QR code" onClick={() => {}} />
              ) : (
                (["pickup", "delivery"] as Mode[])
                  .filter((m) => (m === "pickup" ? branch?.modes.pickup !== false : branch?.modes.delivery))
                  .map((m) => (
                    <ChoiceRow
                      key={m}
                      on={mode === m}
                      icon={MODE_ICON[m]}
                      title={MODE_LABEL[m]}
                      hint={m === "pickup" ? `Ready in about ${branch?.prepMinutes ?? 20} min at ${branch?.name ?? "the branch"}` : branch?.delivery ? `Within ${branch.delivery.radiusKm} km` : undefined}
                      onClick={() => cart.setMode(m)}
                    />
                  ))
              )}
            </div>

            {mode !== "dine_in" && branch && (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-2">
                  <IconCircle icon={Clock} size="sm" /> When
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="When">
                  <ChoiceRow on={when === "now"} icon={Zap} title="As soon as possible" hint={branch.state.acceptingOrders ? `About ${branch.prepMinutes} min` : "Closed now"} onClick={() => branch.state.acceptingOrders && setWhen("now")} />
                  <label className={cn("flex min-h-14 items-center gap-3 rounded-panel border p-3 transition-colors", when !== "now" ? "border-brand bg-brand-soft" : "border-line")}>
                    <IconCircle icon={Clock} size="lg" tone={when !== "now" ? "brand" : "subtle"} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink">Later</span>
                      <select
                        value={when === "now" ? "" : when}
                        onChange={(e) => setWhen(e.target.value || "now")}
                        aria-label="Choose a time"
                        className="mt-0.5 w-full bg-transparent text-base text-ink-2 focus:outline-none"
                      >
                        <option value="">{slots.length ? "Choose a time" : "No time in the next 2 days"}</option>
                        {slots.map((s) => (
                          <option key={s.toISOString()} value={s.toISOString()}>
                            {timeInWords(s)}
                          </option>
                        ))}
                      </select>
                    </span>
                  </label>
                </div>
              </div>
            )}

            {mode === "delivery" && (
              <div className="mt-5 space-y-3">
                <p className="flex items-center gap-2 text-sm font-medium text-ink-2">
                  <IconCircle icon={MapPin} size="sm" /> Where to bring it
                </p>
                <MapPicker
                  center={point ?? (branch?.latitude ? { latitude: branch.latitude, longitude: branch.longitude! } : { latitude: -1.944072, longitude: 30.061885 })}
                  fix={fix}
                  onLocate={findMe}
                  locating={locating}
                  onChange={(p, byHand) => {
                    if (!byHand && !fix) return;
                    setPoint(p);
                    describe(p);
                  }}
                  className="h-64 rounded-panel"
                />
                <p className="text-xs text-muted">{point ? `Pin at ${placeGuess ?? "the place you chose"}. Move the map to correct it.` : "Tap the locate button or move the map so the pin is on your door."}</p>
                <TextField
                  label="Address and directions"
                  icon={MapPin}
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="e.g. KG 11 Ave, house 12, blue gate"
                  autoComplete="street-address"
                  maxLength={255}
                  required
                />
              </div>
            )}
          </Card>

          {/* who it is for */}
          <Card className="p-5 sm:p-6">
            <CardHeader icon={UserRound} title="Your details" hint={needContact ? "So the branch can reach you about the order." : "Optional at a table."} />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField label="Your name" icon={UserRound} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="name" optional={!needContact} required={needContact} />
              <TextField label="Phone number" icon={Phone} type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} autoComplete="tel" placeholder="078…" optional={!needContact} required={needContact} />
            </div>
            <div className="mt-4">
              <TextAreaField label={mode === "delivery" ? "A note for the kitchen or the rider" : "A note for the kitchen"} icon={Pencil} rows={2} maxLength={500} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} optional />
            </div>
            {/* only robots fill this in: people never see it */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} className="hidden" aria-hidden />
          </Card>
        </div>

        {/* the summary, with the send button inside its card */}
        <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
          <CardHeader icon={ShoppingBag} title="Your order" hint={`${cart.count} item${cart.count === 1 ? "" : "s"}`} />
          <ul className="mt-4 divide-y divide-line">
            {cart.lines.map((l) => (
              <li key={l.key} className="flex gap-3 py-2.5 text-sm">
                <span className="font-semibold text-ink tabular-nums">{l.quantity}×</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{l.name}</span>
                  {l.optionsText && <span className="block text-xs text-muted">{l.optionsText}</span>}
                </span>
                <Price amount={l.unitPrice * l.quantity} className="font-medium text-ink tabular-nums" />
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-2 rounded-panel bg-subtle p-3.5 text-sm">
            <p className="flex justify-between text-ink-2">
              <span>Food</span> <Price amount={cart.subtotal} className="font-medium text-ink tabular-nums" />
            </p>
            {mode === "delivery" && (
              <p className="flex justify-between text-ink-2">
                <span>Delivery</span> {fee ? <Price amount={fee} className="font-medium text-ink tabular-nums" /> : <span className="font-medium text-ink">Free</span>}
              </p>
            )}
            <p className="flex items-baseline justify-between border-t border-line pt-2 text-base font-semibold text-ink">
              <span>Total</span> <Price amount={cart.subtotal + fee} charged className="text-right tabular-nums" />
            </p>
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm text-ink-2">
            <IconCircle icon={CreditCard} size="sm" /> {PAY_WORDS[mode]}
          </p>
          {short > 0 && (
            <Note icon={TriangleAlert} tone="warning" className="mt-3">
              Delivery starts at <Price amount={branch!.delivery!.minOrder} /> of food: add <Price amount={short} /> more, or choose pick-up.
            </Note>
          )}
          {mode === "dine_in" && branch && !branch.state.acceptingOrders && (
            <Note icon={TriangleAlert} tone="warning" className="mt-3">
              {branch.name} is not taking orders right now. Ask a waiter.
            </Note>
          )}
          {error && (
            <Note icon={TriangleAlert} tone="danger" className="mt-3">
              {error}
            </Note>
          )}
          {why && !sending && <p className="mt-3 text-center text-sm font-medium text-muted lg:text-left">{why}</p>}
          {/* the button inside the card, on wide screens */}
          <button
            type="submit"
            disabled={!ready}
            className="mt-4 hidden h-14 w-full items-center justify-center gap-2.5 rounded-full bg-brand text-base font-semibold text-on-brand shadow-pop transition-transform active:scale-[0.98] disabled:opacity-45 disabled:shadow-none lg:flex"
          >
            <IconCircle icon={Send} size="md" tone="inherit" />
            {sending ? "Sending…" : <>Place order · <Price amount={cart.subtotal + fee} /></>}
          </button>
        </Card>
      </div>

      {/* on phones the button is a bar above the tabs, always in reach of the thumb */}
      <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md lg:hidden">
        {why && !sending && <p className="mb-1.5 rounded-full bg-surface/95 px-3 py-1 text-center text-xs font-semibold text-ink-2 shadow-card backdrop-blur">{why}</p>}
        <button
          type="submit"
          disabled={!ready}
          className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-brand text-base font-semibold text-on-brand shadow-pop transition-transform active:scale-[0.98] disabled:bg-faint disabled:shadow-none"
        >
          <IconCircle icon={Send} size="md" tone="inherit" />
          {sending ? "Sending…" : <>Place order · <Price amount={cart.subtotal + fee} /></>}
        </button>
      </div>
      {/* room under the last card for that bar */}
      <div className="h-20 lg:hidden" aria-hidden />
    </form>
  );
}

function CheckoutSkeleton() {
  return (
    <div role="status" aria-label="Loading your order…" className="mx-auto grid max-w-[1100px] animate-fade gap-4 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-3 rounded-card bg-surface p-6 shadow-card">
            <Bone className="h-5 w-40" />
            <div className="hd-skeleton h-14 rounded-panel" />
            <div className="hd-skeleton h-14 rounded-panel" />
          </div>
        ))}
      </div>
      <div className="hd-skeleton h-80 rounded-card" />
    </div>
  );
}
