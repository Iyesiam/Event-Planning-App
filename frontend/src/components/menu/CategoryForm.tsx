"use client";

import { useEffect, useState } from "react";
import { CircleCheck, ListOrdered, Plus, Tag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import type { Category } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { CATEGORY_ICON } from "@/lib/shop";

/** One form to add or edit a category: its name, its icon (shown to customers) and its place in the menu. */
export function CategoryForm({ open, category, onClose, onSaved }: { open: boolean; category: Category | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("plate");
  const [sortOrder, setSortOrder] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? "");
    setIcon(category?.icon ?? "plate");
    setSortOrder(String(category?.sortOrder ?? 0));
    setError("");
  }, [open, category]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name, icon, sortOrder: Number(sortOrder) || 0 };
      const r = category
        ? await api<{ message: string }>(`/admin/menu/categories/${category.id}`, { method: "PUT", body })
        : await api<{ message: string }>("/admin/menu/categories", { method: "POST", body });
      toast.success(r.message);
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} icon={Tag} title={category ? `Edit ${category.name}` : "Add a category"} description="Customers see categories as tiles above the dishes." locked={busy}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <TextField label="Name" icon={Tag} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} placeholder="e.g. Burgers" autoFocus />
          <TextField label="Order" icon={ListOrdered} type="number" min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} hint="Lower first" />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-2">Icon</legend>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10" role="radiogroup" aria-label="Icon">
            {Object.entries(CATEGORY_ICON).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={icon === key}
                aria-label={key}
                title={key}
                onClick={() => setIcon(key)}
                className={cn("flex aspect-square items-center justify-center rounded-full border transition-colors", icon === key ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-ink-2 hover:border-faint")}
              >
                <Icon className="size-5" aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p className="text-sm font-medium text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" icon={category ? CircleCheck : Plus} loading={busy}>
            {category ? "Save" : "Add category"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
