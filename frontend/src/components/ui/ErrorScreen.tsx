"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, House, RotateCcw } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

/**
 * The page shown when something is missing or broke: big code, plain words,
 * and the ways out (try again, go back, go home). Used full screen for the
 * public site and inside the console for pages behind the sign-in.
 */
export function ErrorScreen({
  code,
  icon,
  title,
  message,
  onRetry,
  homeHref = "/",
  homeLabel = "Go to the home page",
  detail,
  inShell = false,
}: {
  code: string;
  icon: LucideIcon;
  title: string;
  message: string;
  onRetry?: () => void;
  homeHref?: string;
  homeLabel?: string;
  /** A short reference to quote to support, e.g. Next's error digest */
  detail?: string;
  /** Inside the console (sidebar and top bar around it) rather than full screen */
  inShell?: boolean;
}) {
  return (
    <main className={cn("flex items-center justify-center p-4", inShell ? "min-h-[calc(100dvh-9rem)]" : "min-h-dvh bg-canvas")}>
      <div className="w-full max-w-xl animate-rise rounded-[32px] bg-surface p-8 text-center shadow-card sm:p-12">
        {!inShell && (
          <div className="mb-8 flex justify-center">
            <LogoMark size="lg" />
          </div>
        )}
        <div className="flex items-center justify-center gap-3">
          <IconCircle icon={icon} size="2xl" tone="brand" />
          <p className="text-7xl leading-none font-semibold tracking-tight text-ink tabular-nums sm:text-8xl">{code}</p>
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-muted">{message}</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand pr-5 pl-2 text-sm font-semibold text-on-brand transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.97]"
            >
              <IconCircle icon={RotateCcw} size="md" tone="inherit" />
              Try again
            </button>
          )}
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? window.history.back() : window.location.assign(homeHref))}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface pr-5 pl-2 text-sm font-semibold text-ink transition-[background-color,transform] hover:bg-subtle active:scale-[0.97]"
          >
            <IconCircle icon={ArrowLeft} size="md" />
            Go back
          </button>
          <Link
            href={homeHref}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full pr-5 pl-2 text-sm font-semibold transition-[background-color,transform] active:scale-[0.97]",
              onRetry ? "text-ink-2 hover:bg-subtle" : "bg-ink text-on-ink hover:bg-ink/85",
            )}
          >
            <IconCircle icon={House} size="md" tone={onRetry ? "subtle" : "inherit"} />
            {homeLabel}
          </Link>
        </div>

        {detail && <p className="mt-8 font-mono text-xs text-faint">Reference: {detail}</p>}
      </div>
    </main>
  );
}
