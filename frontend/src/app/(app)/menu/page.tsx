"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ban, BookOpen, CircleCheck, CircleDot, Eye, Leaf, Pencil, Plus, RotateCcw, Sparkles, Tag, Trash2, UtensilsCrossed } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { CategoryForm } from "@/components/menu/CategoryForm";
import { DishForm } from "@/components/menu/DishForm";
import { DishThumb } from "@/components/menu/DishThumb";
import { ActionMenu } from "@/components/ui/ActionMenu";
import type { MenuAction } from "@/components/ui/ActionMenu";
import { ActiveBadge, Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import type { Column, SortState } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useRecordActions } from "@/components/ui/useRecordActions";
import { api, errorMessage, query } from "@/lib/api";
import type { AdminDish, Category, DishList } from "@/lib/admin";
import { downloadCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";
import { categoryIcon } from "@/lib/shop";

type View = "dishes" | "categories";
const DEFAULT_SORT: SortState = { key: "order", order: "asc" };

function DishesTab({ categories, canManage, reloadKey, onEdit, onChanged }: { categories: Category[]; canManage: boolean; reloadKey: number; onEdit: (id: number) => void; onChanged: () => void }) {
  const toast = useToast();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(params.get("categoryId") ?? "");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<DishList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filterParams = useMemo(
    () => ({ search, categoryId, active: status === "active" ? "true" : status === "inactive" ? "false" : undefined, deleted: status === "deleted", sort: sort.key, order: sort.order }),
    [search, categoryId, status, sort],
  );
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const r = await api<DishList>(`/admin/menu/dishes${query({ ...filterParams, page, limit: pageSize })}`);
      if (id !== requestId.current) return;
      setData(r);
      setError("");
      if (r.dishes.length === 0 && r.total > 0 && page > 1) setPage(r.pages);
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filterParams, page, pageSize]);
  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const actions = useRecordActions(onChanged);
  const iconOf = (d: AdminDish) => categories.find((c) => c.id === d.categoryId)?.icon;
  const change = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const rowActions = (d: AdminDish): MenuAction[] => {
    const path = `/admin/menu/dishes/${d.id}`;
    if (d.deletedAt) return canManage ? [{ label: "Restore", icon: RotateCcw, onSelect: () => actions.restore(d.name, path, { restore: "It comes back off the menu; activate it when it is ready to sell." }) }] : [];
    const list: MenuAction[] = [{ label: "View", icon: Eye, href: `/menu/${d.id}` }];
    if (!canManage) return list;
    list.push(
      { label: "Edit", icon: Pencil, onSelect: () => onEdit(d.id) },
      d.isActive
        ? { label: "Deactivate", icon: Ban, onSelect: () => actions.deactivate(d.name, path, { deactivate: "It leaves the menu in every branch until you activate it again." }) }
        : { label: "Activate", icon: CircleCheck, onSelect: () => actions.activate(d.name, path, { activate: "It is back on the menu, in the branches that serve it." }) },
      { label: "Delete", icon: Trash2, tone: "danger", separated: true, onSelect: () => actions.remove(d.name, path, { remove: "It leaves the menu. Past orders keep its name and price. It can be restored." }) },
    );
    return list;
  };

  const exportAll = async () => {
    try {
      const all: AdminDish[] = [];
      for (let p = 1; ; p++) {
        const r = await api<DishList>(`/admin/menu/dishes${query({ ...filterParams, page: p, limit: 100 })}`);
        all.push(...r.dishes);
        if (p >= r.pages) break;
      }
      downloadCsv(
        "dishes",
        [
          { header: "Dish", value: (d) => d.name },
          { header: "Category", value: (d) => d.categoryName },
          { header: "Price (RWF)", value: (d) => d.price },
          { header: "Description", value: (d) => d.description },
          { header: "Vegetarian", value: (d) => (d.isVegetarian ? "Yes" : "") },
          { header: "Spicy", value: (d) => (d.isSpicy ? "Yes" : "") },
          { header: "Popular", value: (d) => (d.isFeatured ? "Yes" : "") },
          { header: "Times ordered", value: (d) => d.timesOrdered },
          { header: "Status", value: (d) => (d.deletedAt ? "Deleted" : d.isActive ? "On the menu" : "Off the menu") },
        ],
        all,
      );
      toast.success(`Exported ${all.length} dish${all.length === 1 ? "" : "es"}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const columns: Column<AdminDish>[] = [
    {
      key: "name",
      header: "Dish",
      sortable: true,
      render: (d) => (
        <div className="flex items-center gap-3">
          <DishThumb dish={d} icon={iconOf(d)} />
          <div className="min-w-0">
            {d.deletedAt ? (
              <p className="truncate font-semibold text-ink">{d.name}</p>
            ) : (
              <Link href={`/menu/${d.id}`} className="block truncate font-semibold text-ink hover:text-brand-strong">
                {d.name}
              </Link>
            )}
            <p className="truncate text-xs text-muted">{d.description ?? "No description"}</p>
          </div>
        </div>
      ),
    },
    { key: "category", header: "Category", className: "hidden md:table-cell", render: (d) => <Badge icon={categoryIcon(iconOf(d))}>{d.categoryName}</Badge> },
    { key: "price", header: "Price", sortable: true, align: "right", render: (d) => <span className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(d.price, "RWF")}</span> },
    {
      key: "tags",
      header: "Tags",
      className: "hidden xl:table-cell",
      render: (d) => (
        <div className="flex flex-wrap gap-1">
          {d.isFeatured && <Badge icon={Sparkles} tone="brand">Popular</Badge>}
          {d.isVegetarian && <Badge icon={Leaf}>Veg</Badge>}
          {!d.isFeatured && !d.isVegetarian && <span className="text-faint">—</span>}
        </div>
      ),
    },
    { key: "timesOrdered", header: "Ordered", sortable: true, align: "right", className: "hidden lg:table-cell", render: (d) => <span className="tabular-nums">{d.timesOrdered}</span> },
    { key: "status", header: "Status", render: (d) => <ActiveBadge active={d.isActive} deleted={!!d.deletedAt} /> },
    { key: "actions", header: "", align: "right", render: (d) => <ActionMenu label={`Actions for ${d.name}`} actions={rowActions(d)} /> },
  ];

  return (
    <>
      <DataTable
        label="Dishes"
        columns={columns}
        rows={data?.dishes ?? []}
        rowKey={(d) => d.id}
        rowHref={(d) => (d.deletedAt ? "" : `/menu/${d.id}`)}
        loading={loading}
        error={error}
        onRetry={load}
        search={search}
        onSearch={change(setSearch)}
        searchPlaceholder="Search dishes"
        filters={
          <>
            <Select label="Category" icon={Tag} value={categoryId} onChange={(e) => change(setCategoryId)(e.target.value)} className="min-w-44">
              <option value="">Every category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select label="Status" icon={CircleDot} value={status} onChange={(e) => change(setStatus)(e.target.value)} className="min-w-40">
              <option value="">Every status</option>
              <option value="active">On the menu</option>
              <option value="inactive">Off the menu</option>
              <option value="deleted">Deleted</option>
            </Select>
          </>
        }
        filtered={!!(search || categoryId || status)}
        onClearFilters={() => {
          setSearch("");
          setCategoryId("");
          setStatus("");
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
        emptyTitle={search || categoryId || status ? "No dishes match" : "No dishes yet"}
        emptyHint={search || categoryId || status ? "Try another search or clear the filters." : canManage ? "Add the first dish: it goes on every branch's menu." : undefined}
      />
    </>
  );
}

function CategoriesTab({
  categories,
  deleted,
  loading,
  error,
  reload,
  canManage,
  showDeleted,
  onEdit,
}: {
  categories: Category[];
  deleted: Category[];
  loading: boolean;
  error: string;
  reload: () => void;
  canManage: boolean;
  showDeleted: boolean;
  onEdit: (category: Category | null) => void;
}) {
  const actions = useRecordActions(reload);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading)
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-16 rounded-card" />
        ))}
      </div>
    );
  const shown = showDeleted ? deleted : categories;
  if (!shown.length)
    return (
      <EmptyState
        icon={Tag}
        title={showDeleted ? "No deleted categories" : "No categories yet"}
        hint={showDeleted ? undefined : "Add categories (Burgers, Drinks…): customers choose them as tiles above the dishes."}
        action={
          canManage && !showDeleted ? (
            <Button icon={Plus} onClick={() => onEdit(null)}>
              Add a category
            </Button>
          ) : undefined
        }
      />
    );

  return (
    <ul className="hd-stagger grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((c) => {
          const path = `/admin/menu/categories/${c.id}`;
          const list: MenuAction[] = c.deletedAt
            ? [{ label: "Restore", icon: RotateCcw, onSelect: () => actions.restore(c.name, path, { restore: "It comes back off the menu; activate it when ready." }) }]
            : [
                { label: "See its dishes", icon: Eye, href: `/menu?categoryId=${c.id}` },
                { label: "Edit", icon: Pencil, onSelect: () => onEdit(c) },
                c.isActive
                  ? { label: "Deactivate", icon: Ban, onSelect: () => actions.deactivate(c.name, path, { deactivate: "It and all its dishes leave the menu in every branch until you activate it again." }) }
                  : { label: "Activate", icon: CircleCheck, onSelect: () => actions.activate(c.name, path, { activate: "It and its dishes are back on the menu." }) },
                { label: "Delete", icon: Trash2, tone: "danger", separated: true, onSelect: () => actions.remove(c.name, path, { remove: c.dishCount ? `It still has ${c.dishCount} dishes: move or delete them first.` : "It leaves the menu. It can be restored." }) },
              ];
          return (
            <li key={c.id} className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
              <IconCircle icon={categoryIcon(c.icon)} size="xl" tone={c.isActive && !c.deletedAt ? "brand" : "subtle"} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{c.name}</p>
                <p className="text-xs text-muted">
                  {c.dishCount ? `${c.dishCount} dish${c.dishCount === 1 ? "" : "es"}` : "No dishes yet"} · order {c.sortOrder}
                </p>
              </div>
              <ActiveBadge active={c.isActive} deleted={!!c.deletedAt} />
              {canManage && <ActionMenu label={`Actions for ${c.name}`} actions={list} />}
            </li>
          );
        })}
    </ul>
  );
}

function MenuPage() {
  const { can } = useAuth();
  const canManage = can(P.MANAGE_MENU);
  const [view, setView] = useState<View>("dishes");
  const [categories, setCategories] = useState<Category[]>([]);
  const [deleted, setDeleted] = useState<Category[]>([]);
  const [showDeleted, setShowDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dishForm, setDishForm] = useState<{ open: boolean; id?: number }>({ open: false });
  const [categoryForm, setCategoryForm] = useState<{ open: boolean; category: Category | null }>({ open: false, category: null });
  const [dishesKey, setDishesKey] = useState(0);
  const dishesChanged = () => {
    setDishesKey((k) => k + 1);
    loadCategories();
  };

  const loadCategories = useCallback(async () => {
    try {
      const [live, gone] = await Promise.all([api<{ categories: Category[] }>("/admin/menu/categories"), api<{ categories: Category[] }>("/admin/menu/categories?deleted=true")]);
      setCategories(live.categories);
      setDeleted(gone.categories);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  return (
    <>
      <PageHeader
        icon={BookOpen}
        title="Menu"
        subtitle="The dishes every branch can serve, in their categories"
        actions={
          canManage && (
            <>
              {view === "categories" && deleted.length > 0 && (
                <Button variant="secondary" icon={showDeleted ? Tag : Trash2} onClick={() => setShowDeleted((s) => !s)}>
                  {showDeleted ? "Back to categories" : `Deleted (${deleted.length})`}
                </Button>
              )}
              <Button icon={Plus} onClick={() => (view === "dishes" ? setDishForm({ open: true }) : setCategoryForm({ open: true, category: null }))} disabled={view === "dishes" && !categories.length}>
                {view === "dishes" ? "Add dish" : "Add category"}
              </Button>
            </>
          )
        }
      />
      <Tabs<View>
        label="What to show"
        value={view}
        onChange={setView}
        className="mb-5"
        options={[
          { id: "dishes", label: "Dishes", icon: UtensilsCrossed },
          { id: "categories", label: "Categories", icon: Tag, count: categories.length },
        ]}
      />
      {view === "dishes" ? (
        !loading && !categories.length ? (
          <EmptyState icon={Tag} title="Start with the categories" hint="Dishes go in categories (Burgers, Drinks…). Add one first." action={canManage ? <Button icon={Plus} onClick={() => setView("categories")}>Go to categories</Button> : undefined} />
        ) : (
          <DishesTab categories={categories} canManage={canManage} reloadKey={dishesKey} onEdit={(id) => setDishForm({ open: true, id })} onChanged={dishesChanged} />
        )
      ) : (
        <CategoriesTab categories={categories} deleted={deleted} loading={loading} error={error} reload={loadCategories} canManage={canManage} showDeleted={showDeleted} onEdit={(category) => setCategoryForm({ open: true, category })} />
      )}
      {canManage && (
        <>
          <DishForm open={dishForm.open} dishId={dishForm.id} categories={categories} onClose={() => setDishForm({ open: false })} onSaved={dishesChanged} />
          <CategoryForm open={categoryForm.open} category={categoryForm.category} onClose={() => setCategoryForm({ open: false, category: null })} onSaved={loadCategories} />
        </>
      )}
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.MANAGE_MENU]}>
      <Suspense>
        <MenuPage />
      </Suspense>
    </RequireAnyPermission>
  );
}
