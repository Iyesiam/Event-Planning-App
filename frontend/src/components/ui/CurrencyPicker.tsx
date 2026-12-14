"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronDown, Coins, Search } from "lucide-react";
import { IconCircle } from "./IconCircle";
import { cn } from "@/lib/cn";
import { COUNTRIES, countriesOf, currencyFlag, flag, fold } from "@/lib/countries";

type Option = { code: string; name: string };
/** One row of the list: a currency, or a country using one */
type Row = { key: string; currency: string; mark: string | null; title: string; detail: string };

/** "France, Germany, Italy +17 more" */
function placesOf(code: string) {
  const names = countriesOf(code).map((c) => c.name);
  return names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} +${names.length - 3} more`;
}

/** The circle a row starts with: the flag, or a coin when the currency is shared */
function Mark({ mark }: { mark: string | null }) {
  return mark ? (
    <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-subtle text-base leading-none">
      {mark}
    </span>
  ) : (
    <IconCircle icon={Coins} size="md" tone="subtle" />
  );
}

/**
 * Choosing a currency by what it is called or where it is used: type a
 * country ("Kenya", "France"), a currency ("shilling") or a code ("KES").
 * `options` are the currencies that can be chosen. `pill` is the compact
 * button of the site's top bar; otherwise a full-width field.
 */
export function CurrencyPicker({
  options,
  value,
  onChange,
  label,
  pill = false,
  placeholder = "Choose a currency",
  className,
}: {
  options: Option[];
  value: string | null;
  onChange: (code: string) => void;
  label: string;
  pill?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const current = options.find((o) => o.code === value) ?? null;

  const rows: Row[] = useMemo(() => {
    const allowed = new Set(options.map((o) => o.code));
    const q = fold(query.trim());
    const currencyRow = (o: Option): Row => ({ key: o.code, currency: o.code, mark: currencyFlag(o.code), title: `${o.name} · ${o.code}`, detail: placesOf(o.code) || o.name });
    if (!q) return options.map(currencyRow);
    // currencies matching by code or name first, then each country matching by name
    const byCurrency = options.filter((o) => fold(o.code).includes(q) || fold(o.name).includes(q)).map(currencyRow);
    const byCountry = COUNTRIES.filter((c) => allowed.has(c.currency) && fold(c.name).includes(q)).map((c): Row => {
      const o = options.find((x) => x.code === c.currency)!;
      return { key: `${c.code}-${c.currency}`, currency: c.currency, mark: flag(c.code), title: c.name, detail: `${o.name} · ${o.code}` };
    });
    return [...byCurrency, ...byCountry];
  }, [options, query]);

  useEffect(() => setActive(0), [query, open]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const choose = (code: string) => {
    onChange(code);
    setOpen(false);
    setQuery("");
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(rows.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active]) choose(rows[active].currency);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={box} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current ? `${current.name} (${current.code})` : "none chosen"}`}
        className={cn(
          "flex items-center gap-2 text-sm font-semibold text-ink transition-colors",
          pill ? "h-10 rounded-full bg-subtle pr-2.5 pl-1.5 text-ink-2 hover:bg-line" : "h-11 w-full rounded-full border border-line bg-surface pr-3 pl-2 hover:border-faint",
        )}
      >
        <Mark mark={current ? currencyFlag(current.code) : null} />
        <span className={cn("truncate", !pill && "flex-1 text-left", !current && "font-normal text-faint")}>{current ? (pill ? current.code : `${current.name} · ${current.code}`) : placeholder}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden />
      </button>

      {open && (
        <div className={cn("absolute z-50 mt-2 animate-drop overflow-hidden rounded-[22px] border border-line bg-surface shadow-pop", pill ? "right-0 w-[min(22rem,calc(100vw-1.5rem))]" : "left-0 w-full min-w-[18rem]")}>
          <div className="relative border-b border-line p-2">
            <IconCircle icon={Search} size="sm" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2" />
            <input
              ref={input}
              role="combobox"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={rows[active] ? `${id}-${rows[active].key}` : undefined}
              aria-label={`${label}: search by country or currency`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKey}
              placeholder="Country or currency, e.g. Kenya"
              className="h-10 w-full rounded-full bg-subtle pr-3 pl-10 text-sm text-ink placeholder:text-faint focus:outline-none"
            />
          </div>
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto p-1.5">
            {rows.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted">Nothing found for “{query}”. Try the country&apos;s name.</li>
            ) : (
              rows.map((r, i) => (
                <li
                  key={r.key}
                  id={`${id}-${r.key}`}
                  role="option"
                  aria-selected={r.currency === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(r.currency)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-[16px] px-2.5 py-2", i === active ? "bg-subtle" : "", r.currency === value && "ring-1 ring-ink/20")}
                >
                  <Mark mark={r.mark} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{r.title}</span>
                    <span className="block truncate text-xs text-muted">{r.detail}</span>
                  </span>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
