"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Banknote, CircleCheck, CircleSlash, Flame, Hash, Layers, Leaf, ListOrdered, Pencil, ReceiptText, Sparkles, Store, Tag, Trash2, Users, UtensilsCrossed, Zap } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { useBranchList } from "@/components/branches/useBranchList";
import { DishForm } from "@/components/menu/DishForm";
import { ActiveBadge, Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, Detail } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { useRecordActions } from "@/components/ui/useRecordActions";
import { api, errorMessage } from "@/lib/api";
import type { AdminDish, BranchDishSetting, Category } from "@/lib/admin";
import { formatDateTime, formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

type AtBranch = { branchId: number; branchName: string; setting: BranchDishSetting | null };

function DishPage({ id }: { id: string }) {
  const router = useRouter();
  const { can } = useAuth();
  const canManage = can(P.MANAGE_MENU);
  const branches = useBranchList();
  const [dish, setDish] = useState<AdminDish | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [atBranches, setAtBranches] = useState<AtBranch[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, c] = await Promise.all([api<{ dish: AdminDish }>(`/admin/menu/dishes/${id}`), api<{ categories: Category[] }>("/admin/menu/categories")]);
      setDish(d.dish);
      setCategories(c.categories);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  // how each branch serves it: on its menu or not, sold out, its own price
  useEffect(() => {
    if (!branches.length) return;
    Promise.all(
      branches.map((b) =>
        api<{ dishes: BranchDishSetting[] }>(`/admin/menu/branches/${b.id}`)
          .then((r) => ({ branchId: b.id, branchName: b.name, setting: r.dishes.find((x) => x.id === Number(id)) ?? null }))
          .catch(() => ({ branchId: b.id, branchName: b.name, setting: null })),
      ),
    ).then(setAtBranches);
  }, [branches, id, dish]);

  const actions = useRecordActions(load);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!dish) return <DetailSkeleton label="Loading the dish" />;

  const path = `/admin/menu/dishes/${dish.id}`;
  const category = categories.find((c) => c.id === dish.categoryId);
  const groups = dish.optionGroups ?? [];

  return (
    <>
      <PageHeader
        icon={UtensilsCrossed}
        title={dish.name}
        subtitle={`${dish.categoryName} · ${formatMoney(dish.price, "RWF")}`}
        back={{ href: "/menu", label: "Menu" }}
        actions={
          canManage && (
            <>
              {dish.isActive ? (
                <Button variant="secondary" icon={Ban} onClick={() => actions.deactivate(dish.name, path, { deactivate: "It leaves the menu in every branch until you activate it again." })}>
                  Deactivate
                </Button>
              ) : (
                <Button variant="secondary" icon={CircleCheck} onClick={() => actions.activate(dish.name, path, { activate: "It is back on the menu, in the branches that serve it." })}>
                  Activate
                </Button>
              )}
              <Button variant="dangerOutline" icon={Trash2} onClick={() => actions.remove(dish.name, path, { remove: "It leaves the menu. Past orders keep its name and price. It can be restored from the list." }, () => router.push("/menu"))}>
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
            <div className="flex flex-col sm:flex-row">
              <div className="flex aspect-[4/3] items-center justify-center bg-brand-soft sm:aspect-auto sm:w-64">
                {dish.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={dish.photoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <CategoryIcon name={category?.icon} className="size-16 text-brand-strong" />
                )}
              </div>
              <div className="min-w-0 flex-1 p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <ActiveBadge active={dish.isActive} />
                  {dish.isFeatured && <Badge icon={Sparkles} tone="brand">Popular</Badge>}
                  {dish.isVegetarian && <Badge icon={Leaf}>Vegetarian</Badge>}
                  {dish.isSpicy && <Badge icon={Flame}>Spicy</Badge>}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-2">{dish.description ?? "No description yet."}</p>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Detail icon={Banknote} label="Price">
                    {formatMoney(dish.price, "RWF")}
                  </Detail>
                  <Detail icon={Tag} label="Category">
                    {dish.categoryName}
                  </Detail>
                  <Detail icon={Zap} label="Energy">
                    {dish.calories ? `${dish.calories} kcal` : "Not set"}
                  </Detail>
                  <Detail icon={Users} label="Serves">
                    {dish.serves ? `${dish.serves} ${dish.serves === 1 ? "person" : "people"}` : "Not set"}
                  </Detail>
                  <Detail icon={ReceiptText} label="Ordered">
                    {dish.timesOrdered ? `${dish.timesOrdered} time${dish.timesOrdered === 1 ? "" : "s"}` : "Not yet"}
                  </Detail>
                  <Detail icon={ListOrdered} label="Place in its category">
                    {dish.sortOrder}
                  </Detail>
                </dl>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader icon={Layers} title="Choices" hint={groups.length ? "What the customer chooses when adding it" : undefined} />
            {groups.length === 0 ? (
              <p className="mt-4 rounded-panel bg-subtle p-4 text-sm text-muted">No choices: it is ordered as it is.</p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {groups.map((g) => (
                  <div key={g.id ?? g.name} className="rounded-panel border border-line p-4">
                    <p className="flex items-center justify-between gap-2 font-semibold text-ink">
                      {g.name}
                      <span className="text-xs font-medium text-muted">
                        {g.minChoices === g.maxChoices ? `Choose ${g.minChoices}` : g.minChoices === 0 ? `Optional, up to ${g.maxChoices}` : `Choose ${g.minChoices}–${g.maxChoices}`}
                      </span>
                    </p>
                    <ul className="mt-2 divide-y divide-line text-sm">
                      {g.choices.map((c) => (
                        <li key={c.id ?? c.name} className="flex justify-between py-1.5 text-ink-2">
                          {c.name}
                          <span className="tabular-nums">{c.priceDelta ? `${c.priceDelta > 0 ? "+" : "−"} ${formatMoney(Math.abs(c.priceDelta), "RWF")}` : "Included"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card className="p-5">
          <CardHeader icon={Store} title="At each branch" hint="Change it on a branch's menu page" />
          {!atBranches ? (
            <p className="mt-4 text-sm text-muted">{branches.length ? "Loading…" : "No branches yet."}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {atBranches.map((b) => (
                <li key={b.branchId} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{b.branchName}</p>
                    <p className="text-xs text-muted tabular-nums">
                      {b.setting?.branchPrice != null ? `Its own price: ${formatMoney(b.setting.branchPrice, "RWF")}` : `${formatMoney(dish.price, "RWF")}, the usual price`}
                    </p>
                  </div>
                  {!b.setting?.isListed ? (
                    <Badge icon={CircleSlash}>Not served</Badge>
                  ) : b.setting.soldOut ? (
                    <Badge icon={Hash} tone="warning">Sold out</Badge>
                  ) : (
                    <Badge icon={CircleCheck} tone="success">Served</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">Added {formatDateTime(dish.createdAt)} · changed {formatDateTime(dish.updatedAt)}</p>
        </Card>
      </div>

      {canManage && <DishForm open={editing} dishId={dish.id} categories={categories} onClose={() => setEditing(false)} onSaved={() => load()} />}
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAnyPermission permissions={[P.MANAGE_MENU]}>
      <DishPage id={id} />
    </RequireAnyPermission>
  );
}
