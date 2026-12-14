"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import type { OptionGroupInput } from "@/lib/admin";

const blankGroup = (): OptionGroupInput => ({ name: "", minChoices: 1, maxChoices: 1, choices: [{ name: "", priceDelta: 0 }, { name: "", priceDelta: 0 }] });

/** "Choose 1", "Optional, up to 3"…: the rule a group's numbers make, as the customer reads it. */
function ruleInWords(g: OptionGroupInput) {
  if (g.minChoices === g.maxChoices) return `The customer chooses exactly ${g.minChoices}`;
  if (g.minChoices === 0) return g.maxChoices === 1 ? "Optional: at most one" : `Optional: up to ${g.maxChoices}`;
  return `The customer chooses ${g.minChoices} to ${g.maxChoices}`;
}

const inputClass = "h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-ink focus:outline-none focus:ring-4 focus:ring-ink/5";

/**
 * A dish's choices, in groups: "Size" (choose 1: Regular, Large +2,000),
 * "Extras" (optional, up to 3)… Each choice can add to the price (or take
 * from it).
 */
export function OptionGroupsEditor({ value, onChange }: { value: OptionGroupInput[]; onChange: (v: OptionGroupInput[]) => void }) {
  const setGroup = (i: number, g: Partial<OptionGroupInput>) => onChange(value.map((x, j) => (j === i ? { ...x, ...g } : x)));
  const move = (i: number, by: number) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {value.length === 0 && <p className="rounded-panel border border-dashed border-line p-4 text-center text-sm text-muted">No choices: the dish is ordered as it is. Add a group for sizes, extras or sides.</p>}
      {value.map((g, i) => {
        const n = g.choices.length;
        return (
          <div key={i} className="rounded-panel border border-line p-3.5">
            <div className="flex items-center gap-2">
              <input className={`${inputClass} w-full min-w-0`} value={g.name} onChange={(e) => setGroup(i, { name: e.target.value })} placeholder="Group name, e.g. Size" maxLength={60} aria-label={`Group ${i + 1} name`} required />
              <IconButton label="Move up" icon={ArrowUp} tone="plain" disabled={i === 0} onClick={() => move(i, -1)} />
              <IconButton label="Move down" icon={ArrowDown} tone="plain" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
              <IconButton label={`Remove ${g.name || "this group"}`} icon={Trash2} tone="plain" onClick={() => onChange(value.filter((_, j) => j !== i))} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <label className="flex items-center gap-2 whitespace-nowrap">
                At least
                <input type="number" className={`${inputClass} w-16`} min={0} max={n} value={g.minChoices} onChange={(e) => setGroup(i, { minChoices: Math.max(0, Number(e.target.value)) })} aria-label="Fewest choices" />
              </label>
              <label className="flex items-center gap-2 whitespace-nowrap">
                at most
                <input type="number" className={`${inputClass} w-16`} min={1} max={n} value={g.maxChoices} onChange={(e) => setGroup(i, { maxChoices: Math.max(1, Number(e.target.value)) })} aria-label="Most choices" />
              </label>
              <span className="text-xs text-muted">{ruleInWords(g)}</span>
            </div>
            <ul className="mt-3 space-y-2">
              {g.choices.map((c, k) => (
                <li key={k} className="flex items-center gap-2">
                  <input
                    className={`${inputClass} w-full min-w-0`}
                    value={c.name}
                    onChange={(e) => setGroup(i, { choices: g.choices.map((x, m) => (m === k ? { ...x, name: e.target.value } : x)) })}
                    placeholder={k === 0 ? "e.g. Regular" : "e.g. Large"}
                    maxLength={60}
                    aria-label={`Choice ${k + 1} name`}
                    required
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap text-muted">
                    + RWF
                    <input
                      type="number"
                      step={50}
                      className={`${inputClass} w-24`}
                      value={c.priceDelta}
                      onChange={(e) => setGroup(i, { choices: g.choices.map((x, m) => (m === k ? { ...x, priceDelta: Number(e.target.value) || 0 } : x)) })}
                      aria-label={`Price added by choice ${k + 1}`}
                    />
                  </label>
                  <IconButton label="Remove this choice" icon={X} tone="plain" disabled={g.choices.length <= 1} onClick={() => setGroup(i, { choices: g.choices.filter((_, m) => m !== k) })} />
                </li>
              ))}
            </ul>
            <Button type="button" size="sm" variant="ghost" icon={Plus} className="mt-2" disabled={n >= 20} onClick={() => setGroup(i, { choices: [...g.choices, { name: "", priceDelta: 0 }] })}>
              Add a choice
            </Button>
          </div>
        );
      })}
      <Button type="button" size="sm" variant="secondary" icon={Plus} disabled={value.length >= 10} onClick={() => onChange([...value, blankGroup()])}>
        Add a group of choices
      </Button>
    </div>
  );
}
