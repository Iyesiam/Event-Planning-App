"use client";

import { Check, Lock, Minus } from "lucide-react";
import { cn } from "@/lib/cn";

export type ToggleState = "on" | "off" | "some";

/**
 * A switch. Green when on, amber when only some of a group is on, grey when
 * off; locked switches show a padlock and cannot be flipped. The knob carries
 * the state as an icon too, so colour is never the only signal.
 */
export function Toggle({
  state,
  onChange,
  label,
  disabled = false,
  locked = false,
  size = "md",
}: {
  state: ToggleState;
  onChange?: () => void;
  /** What the switch controls, for screen readers */
  label: string;
  disabled?: boolean;
  /** Not allowed here at all (e.g. a permission outside the role's level) */
  locked?: boolean;
  size?: "sm" | "md";
}) {
  const on = state !== "off";
  const [track, knob, shift] = size === "sm" ? ["h-5 w-9", "size-4", "translate-x-4"] : ["h-6 w-11", "size-5", "translate-x-5"];
  const Glyph = locked ? Lock : state === "on" ? Check : state === "some" ? Minus : null;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={state === "some" ? "mixed" : on}
      aria-label={label}
      disabled={disabled || locked}
      onClick={onChange}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        track,
        locked ? "cursor-not-allowed bg-subtle ring-1 ring-line ring-inset" : state === "on" ? "bg-success" : state === "some" ? "bg-warning" : "bg-line",
        disabled && !locked && "cursor-not-allowed opacity-60",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex items-center justify-center rounded-full bg-surface shadow-card transition-transform duration-200",
          knob,
          on && !locked ? shift : "translate-x-0",
        )}
      >
        {Glyph && (
          <Glyph
            className={cn("size-3", locked ? "text-faint" : state === "on" ? "text-success" : "text-warning")}
            strokeWidth={3}
          />
        )}
      </span>
    </button>
  );
}

/** A switch with its words beside it; tapping the words flips it too. */
export function ToggleRow({ state, onChange, label, hint, size = "md", className }: { state: ToggleState; onChange: () => void; label: string; hint?: string; size?: "sm" | "md"; className?: string }) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <Toggle state={state} onChange={onChange} label={label} size={size} />
      <button type="button" onClick={onChange} className="min-w-0 text-left" tabIndex={-1} aria-hidden>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </button>
    </div>
  );
}
