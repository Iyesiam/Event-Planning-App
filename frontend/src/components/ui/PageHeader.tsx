import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { IconCircle } from "./IconCircle";

export function PageHeader({
  icon,
  title,
  subtitle,
  back,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-5">
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex h-9 items-center gap-2 rounded-full bg-surface pr-4 pl-1.5 text-sm font-semibold text-ink-2 shadow-card hover:text-ink"
        >
          <IconCircle icon={ArrowLeft} size="sm" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <IconCircle icon={icon} size="2xl" tone="surface" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px] sm:leading-8">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
