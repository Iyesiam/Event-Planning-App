"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, Check, Coins, Eye, Lock, Plus, Trash2 } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { Card, CardHeader, Note } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/Confirm";
import { CurrencyPicker } from "@/components/ui/CurrencyPicker";
import { TextField } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { Toggle } from "@/components/ui/Toggle";
import { api, errorMessage } from "@/lib/api";
import { countriesOf, currencyFlag } from "@/lib/countries";
import { convert } from "@/lib/currency";
import type { Currency } from "@/lib/currency";
import { formatDateTime, formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";

type Rate = { code: string; name: string; rwfPerUnit: number; isActive: boolean; updatedAt: string; updatedByName: string | null };
type Room = { base: string; rates: Rate[]; available: { code: string; name: string }[] };

const number = (text: string) => Number(text.replace(/[,\s]/g, ""));

/**
 * What each currency is worth in RWF. The menu is priced in RWF; customers
 * switch to any active currency here to see what a dish comes to in theirs
 * (they still pay in RWF). Update a rate whenever it moves.
 */
function ExchangeRates() {
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const manage = can(P.MANAGE_EXCHANGE_RATES);
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState("");
  // rates being typed, by code
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState({ code: "", rate: "" });
  const [busy, setBusy] = useState("");
  // the converter
  const [amount, setAmount] = useState("5000");

  const load = useCallback(async () => {
    try {
      const next = await api<Room>("/admin/exchange-rates");
      setRoom(next);
      setDrafts(Object.fromEntries(next.rates.map((r) => [r.code, String(r.rwfPerUnit)])));
      setAdding((a) => ({ ...a, code: next.available.some((c) => c.code === a.code) ? a.code : (next.available[0]?.code ?? "") }));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // every currency as customers get it: RWF, then the active ones
  const visible: Currency[] = useMemo(
    () => (room ? [{ code: "RWF", name: "Rwandan franc", rwfPerUnit: 1 }, ...room.rates.filter((r) => r.isActive).map(({ code, name, rwfPerUnit }) => ({ code, name, rwfPerUnit }))] : []),
    [room],
  );

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!room) return <DetailSkeleton label="Loading the exchange rates" />;

  const save = async (code: string, body: { rwfPerUnit: number | string; isActive?: boolean }, done: string) => {
    setBusy(code);
    try {
      await api(`/admin/exchange-rates/${code}`, { method: "PUT", body });
      toast.success(done);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const remove = (r: Rate) =>
    confirm({
      title: `Remove ${r.code}?`,
      message: `Customers can no longer see prices in ${r.name}s. You can add it again at any time.`,
      confirmLabel: "Remove",
      icon: Trash2,
      tone: "danger",
      action: () => api(`/admin/exchange-rates/${r.code}`, { method: "DELETE" }),
    }).then((ok) => {
      if (ok) {
        toast.success(`${r.code} removed`);
        load();
      }
    });

  const amountValue = number(amount);

  return (
    <>
      <PageHeader icon={Coins} title="Exchange rates" subtitle="What each currency is worth in Rwandan francs. Customers switch to these to see the menu in their own; they pay in RWF." />

      <div className="hd-stagger grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-6">
            <CardHeader icon={Coins} title="Rates" hint="1 unit of each currency in RWF. Update one whenever it moves; prices change on the menu within a minute." />
            {room.rates.length === 0 ? (
              <EmptyState icon={Coins} title="No currencies yet" hint="The menu shows in RWF only. Add the US dollar and the currencies your customers use." />
            ) : (
              <ul className="mt-5 divide-y divide-line">
                {room.rates.map((r) => {
                  const draft = drafts[r.code] ?? "";
                  const changed = number(draft) !== r.rwfPerUnit;
                  const valid = number(draft) > 0;
                  return (
                    <li key={r.code} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="flex w-48 min-w-0 items-center gap-2.5" title={countriesOf(r.code).map((c) => c.name).join(", ")}>
                        <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-subtle text-lg leading-none">{currencyFlag(r.code) ?? "¤"}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink">{r.code}</span>
                          <span className="block truncate text-xs text-muted">{r.name}</span>
                        </span>
                      </span>
                      <form
                        className="flex min-w-0 flex-1 items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (changed && valid) save(r.code, { rwfPerUnit: draft }, `${r.code} rate updated`);
                        }}
                      >
                        <span className="text-sm whitespace-nowrap text-muted">1 {r.code} =</span>
                        <input
                          aria-label={`RWF per ${r.code}`}
                          inputMode="decimal"
                          value={draft}
                          onChange={(e) => setDrafts((d) => ({ ...d, [r.code]: e.target.value }))}
                          disabled={!manage}
                          className="h-10 w-32 min-w-0 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink tabular-nums focus:border-ink focus:outline-none disabled:bg-transparent"
                        />
                        <span className="text-sm text-muted">RWF</span>
                        {manage && changed && (
                          <Button type="submit" size="sm" icon={Check} loading={busy === r.code} disabled={!valid}>
                            Save
                          </Button>
                        )}
                      </form>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-muted">{r.isActive ? "Shown" : "Hidden"}</span>
                        <Toggle
                          size="sm"
                          state={r.isActive ? "on" : "off"}
                          label={`Customers can switch to ${r.code}`}
                          locked={!manage}
                          onChange={() => save(r.code, { rwfPerUnit: r.rwfPerUnit, isActive: !r.isActive }, r.isActive ? `${r.code} hidden from customers` : `${r.code} shown to customers`)}
                        />
                        {manage && <IconButton label={`Remove ${r.code}`} icon={Trash2} className="size-8" onClick={() => remove(r)} />}
                      </span>
                      <p className="w-full pl-[2.85rem] text-xs text-faint">
                        {countriesOf(r.code).length > 1 ? `Used in ${countriesOf(r.code).map((c) => c.name).slice(0, 4).join(", ")}${countriesOf(r.code).length > 4 ? ` and ${countriesOf(r.code).length - 4} more` : ""} · ` : ""}
                        Updated {formatDateTime(r.updatedAt)}
                        {r.updatedByName ? ` by ${r.updatedByName}` : ""} · 1 RWF = {(1 / r.rwfPerUnit).toPrecision(3)} {r.code}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {manage ? (
            room.available.length > 0 && (
              <Card className="p-6">
                <CardHeader icon={Plus} title="Add a currency" hint="Its rate: how many RWF one unit is worth." />
                <form
                  className="mt-5 flex flex-wrap items-end gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(adding.code, { rwfPerUnit: adding.rate }, `${adding.code} added`).then(() => setAdding((a) => ({ ...a, rate: "" })));
                  }}
                >
                  <CurrencyPicker options={room.available} value={adding.code || null} onChange={(code) => setAdding((a) => ({ ...a, code }))} label="Currency to add" className="w-72" />
                  <span className="flex items-center gap-2">
                    <span className="text-sm whitespace-nowrap text-muted">1 {adding.code} =</span>
                    <input
                      aria-label={`RWF per ${adding.code}`}
                      inputMode="decimal"
                      value={adding.rate}
                      onChange={(e) => setAdding((a) => ({ ...a, rate: e.target.value }))}
                      placeholder="1450"
                      className="h-10 w-32 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink tabular-nums focus:border-ink focus:outline-none"
                    />
                    <span className="text-sm text-muted">RWF</span>
                  </span>
                  <Button type="submit" icon={Plus} loading={busy === adding.code} disabled={!adding.code || !(number(adding.rate) > 0)}>
                    Add
                  </Button>
                </form>
              </Card>
            )
          ) : (
            <Note icon={Lock}>Changing rates needs the “manage exchange rates” permission.</Note>
          )}
        </div>

        <Card className="self-start p-6">
          <CardHeader icon={Calculator} title="Check a price" hint="What customers see, at the rates above." />
          <div className="mt-5">
            <TextField label="Price (RWF)" icon={Calculator} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <ul className="mt-5 space-y-2">
            {visible.map((c) => {
              const value = amountValue > 0 ? convert(amountValue, "RWF", c.code, visible) : null;
              return (
                <li key={c.code} className="flex items-center justify-between gap-3 rounded-panel bg-subtle px-4 py-2.5">
                  <span className="flex items-center gap-2 text-sm text-ink-2">
                    <IconCircle icon={Eye} size="sm" tone="surface" />
                    {c.name}
                  </span>
                  <span className="text-sm font-semibold text-ink tabular-nums">{value === null ? "No rate" : formatMoney(value, c.code)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.VIEW_EXCHANGE_RATES, P.MANAGE_EXCHANGE_RATES]}>
      <ExchangeRates />
    </RequireAnyPermission>
  );
}
