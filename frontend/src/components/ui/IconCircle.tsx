import type { LucideIcon } from "lucide-react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

// [circle, icon]
const SIZES = {
  xs: ["size-5", "size-3"], // inside chips
  sm: ["size-6", "size-3.5"], // inside small buttons, inputs, menu items
  md: ["size-7", "size-3.5"], // inside buttons and nav items
  lg: ["size-9", "size-4"], // card headers, detail rows
  xl: ["size-10", "size-[18px]"], // table rows, modal headers
  "2xl": ["size-12", "size-5"], // page headers, empty states
} as const;

const TONES = {
  subtle: "bg-subtle text-ink-2",
  surface: "bg-surface text-ink-2 shadow-card",
  brand: "bg-brand-soft text-brand-strong",
  ink: "bg-ink text-on-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  /** A tint of whatever the text colour is; for icons inside buttons, chips and the active nav item */
  inherit: "bg-current/15",
} as const;

export type IconTone = keyof typeof TONES;
export type IconSize = keyof typeof SIZES;

/** The one way an icon appears in this app: inside its own small circle. */
export function IconCircle({
  icon: Icon,
  size = "lg",
  tone = "subtle",
  spinning = false,
  className,
}: {
  icon: LucideIcon;
  size?: IconSize;
  tone?: IconTone;
  /** Shows a spinner in place of the icon */
  spinning?: boolean;
  className?: string;
}) {
  const [circle, glyph] = SIZES[size];
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full", circle, TONES[tone], className)}>
      {/* The inner span keeps the glyph at full strength when the circle is a tint of currentColor */}
      <span className="flex text-current">
        {spinning ? <Loader2 className={cn(glyph, "animate-spin")} /> : <Icon className={glyph} />}
      </span>
    </span>
  );
}
