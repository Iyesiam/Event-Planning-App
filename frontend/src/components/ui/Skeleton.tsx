import { cn } from "@/lib/cn";

/*
 * Loading placeholders shaped like what is coming, so the page does not jump
 * when it arrives. One shimmer (`.hd-skeleton` in globals.css) everywhere;
 * screen readers hear the label once.
 */

export function Bone({ className }: { className?: string }) {
  return <div className={cn("hd-skeleton rounded-full", className)} aria-hidden />;
}

function Busy({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={`${label}…`} className={cn("animate-fade", className)}>
      {children}
    </div>
  );
}

function CardBones({ className, lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div className={cn("rounded-card bg-surface p-6 shadow-card", className)}>
      <div className="flex items-center gap-3">
        <Bone className="size-9" />
        <div className="flex-1 space-y-2">
          <Bone className="h-4 w-40" />
          <Bone className="h-3 w-56 max-w-full" />
        </div>
      </div>
      <div className="mt-6 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Bone key={i} className={cn("h-4", i % 3 === 2 ? "w-2/3" : "w-full")} />
        ))}
      </div>
    </div>
  );
}

/** A module dashboard: a row of number tiles, then charts and lists. */
export function DashboardSkeleton({ label = "Loading the dashboard" }: { label?: string }) {
  return (
    <Busy label={label} className="grid gap-4 xl:grid-cols-5">
      <div className="rounded-card bg-surface p-6 shadow-card xl:col-span-3">
        <div className="flex items-center gap-3">
          <Bone className="size-9" />
          <Bone className="h-4 w-32" />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="hd-skeleton h-32 rounded-[20px]" />
          ))}
        </div>
      </div>
      <CardBones className="xl:col-span-2" lines={4} />
      <div className="rounded-card bg-surface p-6 shadow-card xl:col-span-3">
        <Bone className="h-4 w-40" />
        <div className="mt-6 flex h-60 items-end gap-2">
          {[40, 65, 30, 80, 55, 90, 45, 70, 35, 60, 85, 50, 75, 40].map((h, i) => (
            <div key={i} className="hd-skeleton flex-1 rounded-t-md" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <CardBones className="xl:col-span-2" lines={5} />
    </Busy>
  );
}

/** A record's page: its facts on the left, a map or more facts on the right. */
export function DetailSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <Busy label={label}>
      <div className="mb-5 flex items-center gap-4">
        <Bone className="size-12" />
        <div className="space-y-2">
          <Bone className="h-6 w-56" />
          <Bone className="h-3 w-40" />
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <CardBones lines={4} />
          <CardBones lines={3} />
        </div>
        <div className="space-y-4">
          <CardBones lines={5} />
          <div className="hd-skeleton h-64 rounded-card" />
        </div>
      </div>
    </Busy>
  );
}

/** A form in a modal: label and field pairs. */
export function FormSkeleton({ label = "Loading", fields = 4 }: { label?: string; fields?: number }) {
  return (
    <Busy label={label} className="space-y-5 py-2">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Bone className="h-3 w-28" />
          <Bone className="h-11 w-full" />
        </div>
      ))}
    </Busy>
  );
}

/** The control centre: the trips list beside the big map. */
export function ControlCenterSkeleton() {
  return (
    <Busy label="Loading the live map" className="grid gap-4 lg:h-[calc(100dvh-7.5rem)] lg:min-h-[600px] lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
      <div className="order-2 space-y-3 rounded-card bg-surface p-4 shadow-card lg:order-1">
        <Bone className="h-6 w-32" />
        <Bone className="h-12 w-full" />
        <Bone className="h-10 w-full" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-[20px] border border-line p-4">
            <Bone className="h-4 w-3/4" />
            <Bone className="h-3 w-1/2" />
            <Bone className="h-1.5 w-full" />
          </div>
        ))}
      </div>
      <div className="hd-skeleton order-1 h-[60vh] min-h-[420px] rounded-card lg:order-2 lg:h-full" />
    </Busy>
  );
}

/** One live trip: the panel over the big map. */
export function TripSkeleton() {
  return (
    <Busy label="Loading the trip" className="relative grid gap-4 lg:block lg:h-[calc(100dvh-7.5rem)] lg:min-h-[640px]">
      <div className="hd-skeleton h-[55vh] rounded-card lg:absolute lg:inset-0 lg:h-auto" />
      <div className="space-y-4 rounded-card bg-surface p-5 shadow-pop lg:absolute lg:top-3 lg:bottom-3 lg:left-3 lg:w-[388px]">
        <Bone className="h-9 w-40" />
        <Bone className="h-7 w-48" />
        <Bone className="h-1.5 w-full" />
        <Bone className="h-14 w-full" />
        <Bone className="h-14 w-full" />
        <Bone className="h-20 w-full rounded-panel" />
      </div>
    </Busy>
  );
}

/** Booking options while prices are worked out. */
export function OptionsSkeleton() {
  return (
    <Busy label="Finding prices" className="space-y-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-card bg-surface p-5 shadow-card">
          <Bone className="size-12" />
          <div className="flex-1 space-y-2">
            <Bone className="h-4 w-1/3" />
            <Bone className="h-3 w-1/2" />
          </div>
          <Bone className="h-6 w-24" />
        </div>
      ))}
    </Busy>
  );
}

/** The whole console while the session is checked: sidebar, top bar, content. */
export function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading your workspace…" className="flex min-h-dvh gap-4 px-3 sm:px-4">
      <div className="my-4 hidden h-[calc(100dvh-2rem)] w-64 shrink-0 space-y-3 rounded-card bg-surface p-4 shadow-card lg:block">
        <div className="flex items-center gap-3 pb-3">
          <Bone className="size-10" />
          <Bone className="h-5 w-20" />
        </div>
        {Array.from({ length: 9 }, (_, i) => (
          <Bone key={i} className={cn("h-10", i % 4 === 0 ? "w-2/3" : "w-full")} />
        ))}
      </div>
      <div className="min-w-0 flex-1 space-y-4 pt-4">
        <Bone className="h-14 w-full" />
        <DashboardSkeleton label="Loading your workspace" />
      </div>
    </div>
  );
}
