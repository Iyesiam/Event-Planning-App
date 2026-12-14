import { Bike, CirclePause, Clock, DoorOpen, ShoppingBag, Utensils } from "lucide-react";
import { ActiveBadge, Badge } from "@/components/ui/Badge";
import type { AdminBranch } from "@/lib/admin";

/** Inactive or deleted first; otherwise whether it takes orders right now. */
export function BranchStateBadge({ branch }: { branch: AdminBranch }) {
  if (branch.deletedAt || !branch.isActive) return <ActiveBadge active={branch.isActive} deleted={!!branch.deletedAt} />;
  if (!branch.state) return <ActiveBadge active />;
  if (branch.state.open && branch.state.paused) return <Badge icon={CirclePause} tone="warning">Busy</Badge>;
  if (branch.state.open) return <Badge icon={DoorOpen} tone="success">Open</Badge>;
  return <Badge icon={Clock}>Closed</Badge>;
}

/** The ways to order at a branch, as chips. */
export function BranchModes({ branch }: { branch: Pick<AdminBranch, "dineIn" | "pickup" | "delivery"> }) {
  return (
    <div className="flex flex-wrap gap-1">
      {branch.dineIn && <Badge icon={Utensils}>Table</Badge>}
      {branch.pickup && <Badge icon={ShoppingBag}>Pick-up</Badge>}
      {branch.delivery && <Badge icon={Bike}>Delivery</Badge>}
    </div>
  );
}
