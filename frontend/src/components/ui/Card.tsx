import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";
import type { IconTone } from "./IconCircle";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-card bg-surface shadow-card", className)}>{children}</section>;
}

export function CardHeader({
  icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <IconCircle icon={icon} size="lg" />
        <div className="min-w-0">
          <h2 className="text-base leading-9 font-semibold text-ink">{title}</h2>
          {hint && <p className="-mt-1 text-sm text-muted">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/** One labelled fact with its icon, for view pages. Use inside a <dl>. */
export function Detail({ icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <IconCircle icon={icon} size="lg" />
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 text-sm font-medium break-words text-ink">{children}</dd>
      </div>
    </div>
  );
}

const NOTE_TONES: Record<string, { box: string; icon: IconTone }> = {
  info: { box: "bg-subtle text-muted", icon: "surface" },
  warning: { box: "bg-warning-soft font-medium text-warning", icon: "inherit" },
  danger: { box: "bg-danger-soft font-medium text-danger", icon: "inherit" },
};

/** An inline message with its icon: `info` for notes, `warning` for things to act on, `danger` for errors (announced to screen readers). */
export function Note({
  icon,
  tone = "info",
  className,
  children,
}: {
  icon: LucideIcon;
  tone?: "info" | "warning" | "danger";
  className?: string;
  children: ReactNode;
}) {
  const look = NOTE_TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn("flex items-start gap-3 rounded-panel p-3 text-sm leading-relaxed", look.box, className)}
    >
      <IconCircle icon={icon} size="sm" tone={look.icon} />
      <p className="min-w-0 flex-1 pt-0.5">{children}</p>
    </div>
  );
}
