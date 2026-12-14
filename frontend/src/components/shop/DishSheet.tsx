"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Flame, Leaf, Minus, Pencil, Plus, ShoppingBag, Users, Zap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { IconCircle } from "@/components/ui/IconCircle";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import type { MenuDish, OptionGroup } from "@/lib/shop";
import { unitPriceOf } from "./Cart";
import { Price } from "./Currency";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

/** "Choose 1", "Choose up to 2", "Choose 1 to 3", "Optional". */
function ruleOf(g: OptionGroup) {
  if (g.minChoices === g.maxChoices) return `Choose ${g.minChoices}`;
  if (g.minChoices === 0) return g.maxChoices === 1 ? "Optional" : `Optional · up to ${g.maxChoices}`;
  return `Choose ${g.minChoices} to ${g.maxChoices}`;
}

/**
 * One dish, to choose its options and add it: the photo, what it is, each
 * option group with its rule, how many, a note for the kitchen, and the add
 * button with the line's price. The button stays off until every required
 * choice is made, and says which one is missing.
 */
export function DishSheet({
  dish,
  categoryIconName,
  readyIn,
  onClose,
  onAdd,
}: {
  dish: MenuDish | null;
  categoryIconName?: string;
  /** the branch's preparation time, in minutes */
  readyIn?: number;
  onClose: () => void;
  onAdd: (line: { choiceIds: number[]; quantity: number; note: string | null; unitPrice: number; optionsText: string | null }) => void;
}) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");

  // a fresh choice for each dish opened: the first choice of every "choose exactly 1" group already picked
  useEffect(() => {
    if (!dish) return;
    setChosen(dish.optionGroups.filter((g) => g.minChoices === 1 && g.maxChoices === 1).map((g) => g.choices[0].id));
    setQuantity(1);
    setNote("");
  }, [dish]);

  const missing = useMemo(() => dish?.optionGroups.find((g) => g.choices.filter((c) => chosen.includes(c.id)).length < g.minChoices) ?? null, [dish, chosen]);
  if (!dish) return null;

  const unit = unitPriceOf(dish, chosen);
  // the facts as tiles: how soon, how filling, for how many
  const facts = [
    readyIn ? { icon: Clock, label: "Ready in", value: `~${readyIn} min` } : null,
    dish.calories ? { icon: Zap, label: "Energy", value: `${dish.calories} kcal` } : null,
    dish.serves ? { icon: Users, label: "Serves", value: `${dish.serves} ${dish.serves === 1 ? "person" : "people"}` } : null,
  ].filter(Boolean) as { icon: typeof Clock; label: string; value: string }[];

  const toggle = (g: OptionGroup, id: number) => {
    const inGroup = g.choices.map((c) => c.id);
    setChosen((current) => {
      if (g.maxChoices === 1) return [...current.filter((c) => !inGroup.includes(c)), id];
      if (current.includes(id)) return current.filter((c) => c !== id);
      // full: the newest choice replaces the oldest of the group
      const picked = current.filter((c) => inGroup.includes(c));
      if (picked.length >= g.maxChoices) return [...current.filter((c) => c !== picked[0]), id];
      return [...current, id];
    });
  };

  const optionsText =
    dish.optionGroups
      .map((g) => g.choices.filter((c) => chosen.includes(c.id)).map((c) => c.name).join(", "))
      .filter(Boolean)
      .join(" · ") || null;

  return (
    <Sheet
      open
      onClose={onClose}
      label={dish.name}
      footer={
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-full bg-subtle p-1">
            <button
              type="button"
              aria-label="One fewer"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="flex size-10 items-center justify-center rounded-full bg-surface text-ink shadow-card active:scale-95 disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="w-8 text-center text-base font-semibold text-ink tabular-nums" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="One more"
              onClick={() => setQuantity((q) => Math.min(50, q + 1))}
              className="flex size-10 items-center justify-center rounded-full bg-ink text-on-ink active:scale-95"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            disabled={!!missing || dish.soldOut}
            onClick={() => onAdd({ choiceIds: chosen, quantity, note: note.trim() || null, unitPrice: unit, optionsText })}
            className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 text-[15px] font-semibold text-on-brand shadow-pop transition-transform active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
          >
            <IconCircle icon={ShoppingBag} size="md" tone="inherit" />
            <span className="truncate">
              {dish.soldOut ? "Sold out" : missing ? `Choose a ${missing.name.toLowerCase()}` : <>Add · <Price amount={unit * quantity} /></>}
            </span>
          </button>
        </div>
      }
    >
      {/* the dish: a full-width photo when it has one (the dish-detail shots), else its icon on a tinted card */}
      {dish.photoUrl ? (
        <div className="relative aspect-[4/3] max-h-[44dvh] w-full overflow-hidden bg-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dish.photoUrl} alt="" className="size-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" aria-hidden />
        </div>
      ) : (
        <div className="bg-brand-soft px-5 pt-10 pb-8">
          <div className="mx-auto flex size-36 items-center justify-center rounded-full bg-surface shadow-pop ring-8 ring-surface/60">
            <CategoryIcon name={categoryIconName} className="size-14 text-brand-strong" />
          </div>
        </div>
      )}
      <div className="px-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-2xl leading-tight font-semibold tracking-tight text-ink">{dish.name}</h2>
          <p className="shrink-0 pt-1 text-lg font-semibold text-brand-strong tabular-nums">
            <Price amount={dish.price} />
          </p>
        </div>
        {dish.description && <p className="mt-1.5 text-sm leading-relaxed text-muted">{dish.description}</p>}
        {facts.length > 0 && (
          <dl className={cn("mt-4 grid gap-2", facts.length === 1 ? "grid-cols-1" : facts.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {facts.map((f) => (
              <div key={f.label} className="rounded-panel border border-line p-3">
                <IconCircle icon={f.icon} size="sm" tone="brand" />
                <dt className="mt-2 text-[11px] text-muted">{f.label}</dt>
                <dd className="text-base font-semibold text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {(dish.isVegetarian || dish.isSpicy) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {dish.isVegetarian && <Badge icon={Leaf}>Vegetarian</Badge>}
            {dish.isSpicy && <Badge icon={Flame}>Spicy</Badge>}
          </div>
        )}
      </div>

      <div className="space-y-6 px-5 py-5">
        {dish.optionGroups.map((g) => (
          <fieldset key={g.id}>
            <legend className="flex w-full items-center justify-between gap-2">
              <span className="text-base font-semibold text-ink">{g.name}</span>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", g.minChoices > 0 ? "bg-brand-soft text-brand-strong" : "bg-subtle text-muted")}>{ruleOf(g)}</span>
            </legend>
            <ul className="mt-2.5 space-y-2">
              {g.choices.map((c) => {
                const on = chosen.includes(c.id);
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      role={g.maxChoices === 1 ? "radio" : "checkbox"}
                      aria-checked={on}
                      onClick={() => toggle(g, c.id)}
                      className={cn(
                        "flex min-h-12 w-full items-center gap-3 rounded-panel border px-3 py-2 text-left transition-colors",
                        on ? "border-brand bg-brand-soft" : "border-line hover:border-faint",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center border-2 transition-colors",
                          g.maxChoices === 1 ? "rounded-full" : "rounded-[7px]",
                          on ? "border-brand bg-brand text-on-brand" : "border-faint",
                        )}
                        aria-hidden
                      >
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 text-[15px] font-medium text-ink">{c.name}</span>
                      {c.priceDelta !== 0 && (
                        <span className="shrink-0 text-sm font-semibold text-ink-2 tabular-nums">
                          {c.priceDelta > 0 ? "+ " : "− "}
                          <Price amount={Math.abs(c.priceDelta)} />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}

        <label className="block">
          <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-ink-2">
            <IconCircle icon={Pencil} size="sm" /> Anything for the kitchen? <span className="ml-auto text-xs font-normal text-muted">Optional</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder="e.g. no onions, sauce on the side"
            className="w-full resize-none rounded-panel border border-line bg-surface px-3.5 py-3 text-base text-ink placeholder:text-faint focus:border-brand focus:outline-none"
          />
        </label>
      </div>
    </Sheet>
  );
}
