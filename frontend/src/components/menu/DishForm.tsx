"use client";

import { useEffect, useState } from "react";
import { Banknote, CircleCheck, ListOrdered, NotebookText, Plus, Tag, Users, UtensilsCrossed, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { PhotoField } from "@/components/ui/PhotoField";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { ToggleRow } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import type { AdminDish, Category, OptionGroupInput, PhotoValue } from "@/lib/admin";
import { OptionGroupsEditor } from "./OptionGroupsEditor";

type Form = {
  categoryId: string;
  name: string;
  description: string;
  price: string;
  calories: string;
  serves: string;
  sortOrder: string;
  isVegetarian: boolean;
  isSpicy: boolean;
  isFeatured: boolean;
  photo: PhotoValue;
  optionGroups: OptionGroupInput[];
};

const EMPTY: Form = { categoryId: "", name: "", description: "", price: "", calories: "", serves: "", sortOrder: "0", isVegetarian: false, isSpicy: false, isFeatured: false, photo: null, optionGroups: [] };

/** The form's card: a titled group of fields. */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/**
 * One form to add a dish or edit one (loaded back from the server): what it
 * is, its photo, price and category, its tags, and its choices. Prices are in
 * RWF; each branch can charge its own on the branch's menu page.
 */
export function DishForm({ open, dishId, categories, onClose, onSaved }: { open: boolean; dishId?: number; categories: Category[]; onClose: () => void; onSaved: (dish: AdminDish) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (!dishId) {
      setForm({ ...EMPTY, categoryId: categories.find((c) => !c.deletedAt)?.id.toString() ?? "" });
      return;
    }
    setLoading(true);
    api<{ dish: AdminDish }>(`/admin/menu/dishes/${dishId}`)
      .then(({ dish: d }) =>
        setForm({
          categoryId: String(d.categoryId),
          name: d.name,
          description: d.description ?? "",
          price: String(d.price),
          calories: d.calories ? String(d.calories) : "",
          serves: d.serves ? String(d.serves) : "",
          sortOrder: String(d.sortOrder),
          isVegetarian: d.isVegetarian,
          isSpicy: d.isSpicy,
          isFeatured: d.isFeatured,
          photo: d.photoKey && d.photoUrl ? { id: d.photoKey, url: d.photoUrl } : null,
          optionGroups: (d.optionGroups ?? []).map((g) => ({ name: g.name, minChoices: g.minChoices, maxChoices: g.maxChoices, choices: g.choices.map((c) => ({ name: c.name, priceDelta: c.priceDelta })) })),
        }),
      )
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
    // categories only fill a new dish's default
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dishId]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        categoryId: Number(form.categoryId),
        name: form.name,
        description: form.description,
        price: form.price,
        calories: form.calories || null,
        serves: form.serves || null,
        sortOrder: Number(form.sortOrder) || 0,
        isVegetarian: form.isVegetarian,
        isSpicy: form.isSpicy,
        isFeatured: form.isFeatured,
        optionGroups: form.optionGroups,
        photo: form.photo ? { id: form.photo.id, claimToken: form.photo.claimToken } : null,
      };
      const r = dishId
        ? await api<{ message: string; dish: AdminDish }>(`/admin/menu/dishes/${dishId}`, { method: "PUT", body })
        : await api<{ message: string; dish: AdminDish }>("/admin/menu/dishes", { method: "POST", body });
      toast.success(r.message);
      onSaved(r.dish);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const live = categories.filter((c) => !c.deletedAt);
  return (
    <Modal open={open} onClose={onClose} icon={UtensilsCrossed} title={dishId ? `Edit ${form.name || "the dish"}` : "Add a dish"} description="Every branch serves it unless its menu leaves it off." size="lg" locked={busy}>
      {loading ? (
        <FormSkeleton label="Loading the dish" fields={6} />
      ) : (
        <form onSubmit={save} className="space-y-4">
          <Section title="The dish">
            <PhotoField label="Photo" value={form.photo} onChange={(v) => set("photo", v)} round hint="Shown round on the menu, and full width when the dish opens. Square photos look best." />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name" icon={UtensilsCrossed} value={form.name} onChange={(e) => set("name", e.target.value)} required minLength={2} maxLength={100} placeholder="e.g. Classic beef burger" />
              <SelectField label="Category" icon={Tag} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
                <option value="">Choose a category</option>
                {live.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.isActive ? c.name : `${c.name} (off the menu)`}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextAreaField label="Description" icon={NotebookText} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={500} rows={2} optional placeholder="What is in it, in a sentence" />
            <div className="grid gap-4 sm:grid-cols-4">
              <TextField label="Price (RWF)" icon={Banknote} type="number" min={0} step={50} value={form.price} onChange={(e) => set("price", e.target.value)} required />
              <TextField label="Calories" icon={Zap} type="number" min={0} max={10000} value={form.calories} onChange={(e) => set("calories", e.target.value)} optional />
              <TextField label="Serves" icon={Users} type="number" min={1} max={50} value={form.serves} onChange={(e) => set("serves", e.target.value)} optional />
              <TextField label="Order" icon={ListOrdered} type="number" min={0} max={999} value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} hint="Lower first" />
            </div>
          </Section>

          <Section title="Tags" hint="Customers see these on the dish.">
            <div className="grid gap-3 sm:grid-cols-3">
              <ToggleRow state={form.isVegetarian ? "on" : "off"} onChange={() => set("isVegetarian", !form.isVegetarian)} label="Vegetarian" hint="No meat or fish" />
              <ToggleRow state={form.isSpicy ? "on" : "off"} onChange={() => set("isSpicy", !form.isSpicy)} label="Spicy" hint="Shown with a flame" />
              <ToggleRow state={form.isFeatured ? "on" : "off"} onChange={() => set("isFeatured", !form.isFeatured)} label="Popular" hint="In the row at the top" />
            </div>
          </Section>

          <Section title="Choices" hint="Sizes, extras, sides… with what each adds to the price.">
            <OptionGroupsEditor value={form.optionGroups} onChange={(v) => set("optionGroups", v)} />
          </Section>

          {error && <p className="text-sm font-medium text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" icon={dishId ? CircleCheck : Plus} loading={busy}>
              {dishId ? "Save" : "Add dish"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
