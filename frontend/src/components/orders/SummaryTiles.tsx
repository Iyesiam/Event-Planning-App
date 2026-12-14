import type { LucideIcon } from "lucide-react";
import { Banknote, Bike, ChefHat, Inbox, PackageCheck, ReceiptText } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import type { IconTone } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { formatMoney } from "@/lib/format";
import type { OrderSummary } from "@/lib/staffOrders";

function Tile({ icon, tone, label, value, hint }: { icon: LucideIcon; tone: IconTone; label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card xl:gap-2.5 xl:p-3.5">
      <IconCircle icon={icon} size="xl" tone={tone} />
      <div className="min-w-0">
        <p className="truncate text-xs text-muted">{label}</p>
        <p className={`truncate leading-tight font-semibold whitespace-nowrap text-ink tabular-nums ${value.length > 9 ? "text-base sm:text-lg xl:text-[15px]" : "text-lg sm:text-xl"}`}>{value}</p>
        {hint && <p className="truncate text-[11px] text-muted">{hint}</p>}
      </div>
    </div>
  );
}

/** The board's counts: what waits, what cooks, what is ready, what is out, and today's figures. */
export function SummaryTiles({ summary, deliveries = true }: { summary: OrderSummary | null; deliveries?: boolean }) {
  if (!summary) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Bone key={i} className="h-[76px] rounded-card" />
        ))}
      </div>
    );
  }
  return (
    <div className="hd-stagger grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Tile icon={Inbox} tone={summary.placed ? "warning" : "subtle"} label="New, to accept" value={String(summary.placed)} />
      <Tile icon={ChefHat} tone="brand" label="In the kitchen" value={String(summary.inKitchen)} />
      <Tile icon={PackageCheck} tone={summary.ready ? "success" : "subtle"} label="Ready" value={String(summary.ready)} />
      {deliveries && <Tile icon={Bike} tone="brand" label="On the way" value={String(summary.onTheWay)} />}
      <Tile icon={ReceiptText} tone="subtle" label="Orders today" value={String(summary.today)} hint={`${summary.completedToday} done`} />
      <Tile icon={Banknote} tone="subtle" label="Paid today" value={formatMoney(summary.takenToday, "RWF")} hint={summary.unpaidOpen ? `${summary.unpaidOpen} open unpaid` : "Nothing open unpaid"} />
    </div>
  );
}
