import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, Clock, Crown, Headset, KeyRound, Lock, Pause, PenLine, ShieldCheck, Trash2, UserCog, UsersRound } from "lucide-react";
import { cn } from "@/lib/cn";
import { humanize } from "@/lib/format";
import { moduleIcon } from "@/lib/moduleIcons";
import { TIER_LABEL } from "@/lib/permissions";
import type { Tier, UserStatus } from "@/lib/types";
import { IconCircle } from "./IconCircle";

type Tone = "neutral" | "success" | "warning" | "danger" | "brand" | "ink";

const TONES: Record<Tone, string> = {
  neutral: "bg-subtle text-ink-2 border-line",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-danger-soft text-danger border-danger/20",
  brand: "bg-brand-soft text-brand-strong border-brand/20",
  ink: "bg-ink text-on-ink border-ink",
};

/**
 * The one chip in the app: always 28px high, always with its icon in a small
 * circle at the start. Use the named chips below where one fits.
 */
export function Badge({
  icon,
  tone = "neutral",
  className,
  children,
}: {
  icon: LucideIcon;
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border pr-2.5 pl-[3px] text-xs leading-none font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      <IconCircle icon={icon} size="xs" tone="inherit" />
      {children}
    </span>
  );
}

/** Deleted wins over the stored status. "suspended" is shown as Inactive. */
export function UserStatusBadge({ status, deleted }: { status: UserStatus; deleted?: boolean }) {
  if (deleted) return <Badge icon={Trash2} tone="danger">Deleted</Badge>;
  if (status === "active") return <Badge icon={Check} tone="success">Active</Badge>;
  if (status === "pending") return <Badge icon={Clock} tone="warning">Pending approval</Badge>;
  return <Badge icon={Pause}>Inactive</Badge>;
}

export function ActiveBadge({ active, deleted }: { active: boolean; deleted?: boolean }) {
  if (deleted) return <Badge icon={Trash2} tone="danger">Deleted</Badge>;
  return active ? <Badge icon={Check} tone="success">Active</Badge> : <Badge icon={Pause}>Inactive</Badge>;
}

/** `muted` marks a role that is assigned but currently inactive. */
export function RoleBadge({ name, tone = "neutral", muted = false }: { name: string; tone?: Tone; muted?: boolean }) {
  return (
    <Badge icon={ShieldCheck} tone={muted ? "warning" : tone}>
      {humanize(name)}
    </Badge>
  );
}

export function PermissionBadge({ name }: { name: string }) {
  return <Badge icon={KeyRound}>{humanize(name)}</Badge>;
}

export function ModuleBadge({ module }: { module: string }) {
  return <Badge icon={moduleIcon(module)}>{humanize(module)}</Badge>;
}

const TIER_LOOK: Record<Tier, { icon: LucideIcon; tone: Tone }> = {
  super: { icon: Crown, tone: "ink" },
  admin: { icon: UserCog, tone: "brand" },
  agent: { icon: Headset, tone: "neutral" },
  customer: { icon: UsersRound, tone: "neutral" },
};

/** A role's level: who it stands above and who manages it. */
export function TierBadge({ tier }: { tier: Tier }) {
  const look = TIER_LOOK[tier];
  return <Badge icon={look.icon} tone={look.tone}>{TIER_LABEL[tier]}</Badge>;
}

/** The levels a permission belongs to: the only roles that may ever hold it. */
export function PermissionLevels({ tiers, own }: { tiers?: Tier[]; own?: boolean }) {
  const list: Tier[] = own ? ["customer"] : (tiers ?? []);
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {list.map((t) => (
        <TierBadge key={t} tier={t} />
      ))}
    </span>
  );
}

export function RoleTypeBadge({ system }: { system: boolean }) {
  return system ? <Badge icon={Lock} tone="ink">System</Badge> : <Badge icon={PenLine}>Custom</Badge>;
}
