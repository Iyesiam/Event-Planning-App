"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Banknote, CircleCheck, CircleSlash, ClipboardList, Hash, LayoutList, Pencil, RotateCcw, Search, Store } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { BranchScopePicker } from "@/components/orders/OrderBits";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import type { BranchDishSetting, Category } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";
import { categoryIcon } from "@/lib/shop";

type Show = "all" | "sold_out" | "not_served";
type Change = { soldOut?: boolean; isListed?: boolean; price?: number | string | null };

/** Head office sets a branch's own price for a dish, or goes back to the usual one. */
function PriceForm({ dish, branchName, onClose, onSave }: { dish: BranchDishSetting | null; branchName: string; onClose: () => void; onSave: (dish: BranchDishSetting, price: string | null) => Promise<boolean> }) {
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (dish) setPrice(String(dish.branchPrice ?? dish.basePrice));
  }, [dish]);
  if (!dish) return null;
  const save = async (value: string | null) => {
    setBusy(true);
    if (await onSave(dish, value)) onClose();
    setBusy(false);
  };
  return (
    <Modal open onClose={onClose} icon={Banknote} title={`${dish.name} at ${branchName}`} description={`Usually ${formatMoney(dish.basePrice, "RWF")}. Customers at this branch pay the price set here.`} locked={busy}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(price);
        }}
        className="space-y-4"
      >
        <TextField label="Price here (RWF)" icon={Banknote} type="number" min={0} step={50} value={price} onChange={(e) => setPrice(e.target.value)} required autoFocus />
        <div className="flex flex-wrap justify-end gap-2">
          {dish.branchPrice != null && (
            <Button type="button" variant="secondary" icon={RotateCcw} onClick={() => save(null)} disabled={busy}>
              Use the usual price
            </Button>
          )}
          <Button type="submit" icon={CircleCheck} loading={busy}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DishLine({ dish, icon: Icon, headOffice, busy, onChange, onPrice }: { dish: BranchDishSetting; icon: LucideIcon; headOffice: boolean; busy: boolean; onChange: (c: Change) => void; onPrice: () => void }) {
  const price = dish.branchPrice ?? dish.basePrice;
  return (
    <li className={cn("flex items-center gap-x-4 gap-y-3 py-3", headOffice && "flex-wrap", !dish.isListed && "opacity-70")}>
      <div className={cn("flex min-w-0 flex-1 items-center gap-3", headOffice && "basis-56")}>
        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft">
          {dish.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dish.photoUrl} alt="" className="size-full object-cover" />
          ) : (
            <Icon className="size-5 text-brand-strong" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">
            {headOffice ? (
              <Link href={`/menu/${dish.id}`} className="hover:underline">
                {dish.name}
              </Link>
            ) : (
              dish.name
            )}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted tabular-nums">
            {formatMoney(price, "RWF")}
            {dish.branchPrice != null && <span>(usually {formatMoney(dish.basePrice, "RWF")})</span>}
            {!dish.isActive && <span className="font-medium text-warning">Off the menu everywhere</span>}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-xs font-medium text-ink-2">
          <Toggle size="sm" state={dish.soldOut ? "off" : "on"} onChange={() => onChange({ soldOut: !dish.soldOut })} label={`${dish.name} available`} disabled={busy || !dish.isListed} />
          {dish.soldOut ? "Sold out" : "Available"}
        </label>
        {headOffice && (
          <>
            <label className="flex items-center gap-2 text-xs font-medium text-ink-2">
              <Toggle size="sm" state={dish.isListed ? "on" : "off"} onChange={() => onChange({ isListed: !dish.isListed })} label={`${dish.name} served here`} disabled={busy} />
              {dish.isListed ? "Served" : "Not served"}
            </label>
            <IconButton icon={Pencil} label={`Price of ${dish.name} here`} onClick={onPrice} disabled={busy} />
          </>
        )}
      </div>
    </li>
  );
}

function BranchMenuPage() {
  const { can } = useAuth();
  const scope = useBranchScope(P.MANAGE_MENU);
  const headOffice = can(P.MANAGE_MENU);
  const toast = useToast();
  const [dishes, setDishes] = useState<BranchDishSetting[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pricing, setPricing] = useState<BranchDishSetting | null>(null);
  const [icons, setIcons] = useState<Record<string, string>>({});
  useEffect(() => {
    api<{ categories: Category[] }>("/admin/menu/categories", { quiet: true })
      .then((r) => setIcons(Object.fromEntries(r.categories.map((c) => [c.name, c.icon]))))
      .catch(() => setIcons({}));
  }, []);

  // head office opens on the first branch when none is chosen (a menu is always one branch's)
  const branchId = scope.branchId ?? (scope.headOffice ? (scope.branches[0]?.id ?? null) : null);
  const branchName = scope.branchName ?? scope.branches.find((b) => b.id === branchId)?.name ?? null;

  const load = useCallback(async () => {
    if (!branchId) return;
    setDishes(null);
    try {
      const r = await api<{ dishes: BranchDishSetting[] }>(`/admin/menu/branches/${branchId}`);
      setDishes(r.dishes);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [branchId]);
  useEffect(() => {
    load();
  }, [load]);

  const change = async (dish: BranchDishSetting, body: Change) => {
    setBusyId(dish.id);
    try {
      const r = await api<{ message: string; dishes: BranchDishSetting[] }>(`/admin/menu/branches/${branchId}/dishes/${dish.id}`, { method: "PUT", body });
      setDishes(r.dishes);
      toast.success(r.message);
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => ({ all: dishes?.length ?? 0, sold_out: dishes?.filter((d) => d.isListed && d.soldOut).length ?? 0, not_served: dishes?.filter((d) => !d.isListed).length ?? 0 }), [dishes]);
  const groups = useMemo(() => {
    const words = search.trim().toLowerCase();
    const shown = (dishes ?? []).filter(
      (d) => (show === "all" || (show === "sold_out" ? d.isListed && d.soldOut : !d.isListed)) && (!words || d.name.toLowerCase().includes(words) || d.categoryName.toLowerCase().includes(words)),
    );
    const by = new Map<string, BranchDishSetting[]>();
    for (const d of shown) by.set(d.categoryName, [...(by.get(d.categoryName) ?? []), d]);
    return [...by.entries()];
  }, [dishes, search, show]);

  if (scope.noBranch) return <EmptyState icon={Store} title="You are not in a branch yet" hint="Ask head office to put you in a branch; its menu then shows here." />;

  return (
    <>
      <PageHeader
        icon={ClipboardList}
        title="Branch menu"
        subtitle={headOffice ? "What each branch serves, at what price, and what has run out" : `Mark what has run out at ${branchName ?? "your branch"}`}
        actions={<BranchScopePicker headOffice={scope.headOffice} branches={scope.branches} branchId={branchId} branchName={branchName} onChange={scope.setBranchId} />}
      />

      {!scope.ready ? null : !branchId ? (
        <Card>
          <EmptyState icon={Store} title="No branches yet" hint="Add a branch first: each has its own menu, prices, and what has run out." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <Tabs
              label="Show"
              value={show}
              onChange={setShow}
              options={[
                { id: "all", label: "Every dish", icon: LayoutList, count: counts.all },
                { id: "sold_out", label: "Sold out", icon: Hash, count: counts.sold_out },
                ...(headOffice ? [{ id: "not_served" as const, label: "Not served", icon: CircleSlash, count: counts.not_served }] : []),
              ]}
            />
            <div className="sm:w-72">
              <TextField label="Search" icon={Search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="A dish or a category" />
            </div>
          </div>

          {!dishes ? (
            <Card className="space-y-4 p-5">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Bone className="size-11 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Bone className="h-3.5 w-40" />
                    <Bone className="h-3 w-24" />
                  </div>
                  <Bone className="h-5 w-24" />
                </div>
              ))}
            </Card>
          ) : groups.length === 0 ? (
            <Card>
              <EmptyState
                icon={show === "sold_out" ? CircleCheck : ClipboardList}
                title={dishes.length === 0 ? "No dishes on the menu yet" : search ? "No dish matches your search" : show === "sold_out" ? "Nothing has run out" : "This branch serves every dish"}
                hint={dishes.length === 0 && headOffice ? "Add dishes on the Menu page; every branch serves them unless its menu leaves them off." : undefined}
              />
            </Card>
          ) : (
            groups.map(([category, list]) => (
              <Card key={category} className="px-5 pt-4 pb-1">
                <h2 className="flex items-center justify-between text-sm font-semibold text-ink">
                  {category}
                  <Badge icon={ClipboardList}>{`${list.length} dish${list.length === 1 ? "" : "es"}`}</Badge>
                </h2>
                <ul className="mt-1 divide-y divide-line">
                  {list.map((d) => (
                    <DishLine key={d.id} dish={d} icon={categoryIcon(icons[d.categoryName])} headOffice={headOffice} busy={busyId === d.id} onChange={(c) => change(d, c)} onPrice={() => setPricing(d)} />
                  ))}
                </ul>
              </Card>
            ))
          )}
        </div>
      )}

      <PriceForm dish={pricing} branchName={branchName ?? "this branch"} onClose={() => setPricing(null)} onSave={(d, price) => change(d, { price })} />
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.MANAGE_MENU, P.MANAGE_AVAILABILITY]}>
      <BranchMenuPage />
    </RequireAnyPermission>
  );
}
