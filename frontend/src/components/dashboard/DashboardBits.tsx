import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, UserCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/** One number on a module dashboard. The `ink` tile is the headline number of its group. */
export function Tile({
  icon,
  label,
  value,
  note,
  tone = "subtle",
  href,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  note: string;
  tone?: "subtle" | "ink";
  href?: string;
  className?: string;
}) {
  const ink = tone === "ink";
  const shown = typeof value === "number" ? formatNumber(value) : value;
  // money and other long values step down a size so they stay on one line
  const long = shown.length > 9;
  const size = ink ? (long ? "text-2xl sm:text-3xl" : "text-4xl sm:text-5xl") : long ? "text-xl text-ink sm:text-2xl" : "text-3xl text-ink";
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-sm font-medium ${ink ? "text-on-ink/70" : "text-muted"}`}>{label}</p>
        <IconCircle icon={href ? ArrowUpRight : icon} size="lg" tone={ink ? "inherit" : "surface"} />
      </div>
      <div className="mt-5">
        <p className={`font-semibold tracking-tight whitespace-nowrap tabular-nums ${size}`}>{shown}</p>
        <p className={`mt-1 text-xs ${ink ? "text-on-ink/70" : "text-muted"}`}>{note}</p>
      </div>
    </>
  );
  const look = cn("flex min-w-0 flex-col justify-between rounded-[20px] p-4", ink ? "bg-ink text-on-ink" : "bg-subtle", className);
  return href ? (
    <Link href={href} className={cn(look, "transition-transform hover:-translate-y-0.5")}>
      {body}
    </Link>
  ) : (
    <div className={look}>{body}</div>
  );
}

/** A yellow bar for work waiting on staff, with a button that opens it. */
export function WaitingBar({ icon, text, href, className }: { icon: LucideIcon; text: string; href: string; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-card bg-warning-soft p-3 pl-4", className)}>
      <div className="flex items-center gap-3">
        <IconCircle icon={icon} size="lg" tone="inherit" className="text-warning" />
        <p className="text-sm font-semibold text-ink">{text}</p>
      </div>
      <ButtonLink href={href} variant="dark" size="sm" icon={UserCheck}>
        Review
      </ButtonLink>
    </div>
  );
}

/** A short list of people or things on a dashboard card, each opening its page. */
export function MiniList({ children }: { children: ReactNode }) {
  return <ul className="hd-stagger mt-3 divide-y divide-line">{children}</ul>;
}

export function MiniRow({ href, lead, title, detail, trail }: { href: string; lead: ReactNode; title: string; detail?: ReactNode; trail?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-3">
      {lead}
      <div className="min-w-0 flex-1">
        <Link href={href} className="block truncate text-sm font-semibold text-ink hover:text-brand-strong">
          {title}
        </Link>
        {detail && <p className="truncate text-xs text-muted">{detail}</p>}
      </div>
      {trail}
    </li>
  );
}

/** Two-part bar showing how one total splits, e.g. open and solved tickets. */
export function SplitBar({ parts, unit }: { parts: { label: string; value: number; className: string }[]; unit: string }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value} ${unit}`).join(", ")}>
        {total > 0 && parts.map((p) => <span key={p.label} className={p.className} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5 text-muted">
            <span className={cn("size-2 rounded-full", p.className)} aria-hidden />
            {p.label} <span className="font-semibold text-ink tabular-nums">{formatNumber(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
