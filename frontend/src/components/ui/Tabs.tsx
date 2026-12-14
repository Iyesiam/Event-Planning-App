"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

export type TabOption<T extends string> = { id: T; label: string; icon: LucideIcon; count?: number };

/**
 * A row of pill tabs (a segmented control). Like every control in the app,
 * each option carries its icon in its own small circle.
 */
export function Tabs<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((o) => {
        const selected = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(o.id)}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full pr-4 pl-1 text-sm font-semibold transition-colors active:scale-[0.98]",
              selected ? "bg-ink text-on-ink" : "bg-surface text-ink-2 shadow-card hover:bg-subtle",
            )}
          >
            <IconCircle icon={o.icon} size="sm" tone={selected ? "inherit" : "subtle"} />
            {o.label}
            {o.count !== undefined && o.count > 0 && (
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", selected ? "bg-on-ink/15" : "bg-subtle text-muted")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
