import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Loader2, RotateCcw, ShieldAlert, TriangleAlert } from "lucide-react";
import { Button } from "./Button";
import { IconCircle } from "./IconCircle";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
      <IconCircle icon={Loader2} spinning />
      {label}…
    </div>
  );
}

export function EmptyState({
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
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <IconCircle icon={icon} size="2xl" />
      <p className="mt-4 text-sm font-semibold text-ink">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-muted">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="This could not be loaded"
      hint={message}
      action={
        onRetry && (
          <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}

export function NoAccess() {
  return (
    <div className="rounded-card bg-surface shadow-card">
      <EmptyState
        icon={ShieldAlert}
        title="You do not have access to this page"
        hint="Your role does not include the permission this page needs. Ask an administrator if you think it should."
      />
    </div>
  );
}
