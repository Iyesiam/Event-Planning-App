"use client";

import type { LucideIcon } from "lucide-react";
import { Armchair, Bike, Clock, PauseCircle, ShoppingBag, Store } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { stateInWords } from "@/lib/hours";
import type { BranchState, Mode, PublicBranch } from "@/lib/shop";
import { Price } from "./Currency";

export const MODE_ICON: Record<Mode, LucideIcon> = { dine_in: Armchair, pickup: ShoppingBag, delivery: Bike };

/** Open, busy or closed: a status, in green, amber or grey, with its words. */
export function StateBadge({ state }: { state: BranchState }) {
  const tone = state.acceptingOrders ? "success" : state.open ? "warning" : "neutral";
  return (
    <Badge icon={state.acceptingOrders ? Store : state.open ? PauseCircle : Clock} tone={tone}>
      {stateInWords(state)}
    </Badge>
  );
}

/** The ways a branch takes orders, as chips. */
export function ModeChips({ branch }: { branch: PublicBranch }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {branch.modes.dineIn && <Badge icon={MODE_ICON.dine_in}>At the table</Badge>}
      {branch.modes.pickup && <Badge icon={MODE_ICON.pickup}>Pick-up</Badge>}
      {branch.modes.delivery && branch.delivery && (
        <Badge icon={MODE_ICON.delivery}>
          Delivery{branch.delivery.fee ? <>&nbsp;·&nbsp;<Price amount={branch.delivery.fee} /></> : " · free"}
        </Badge>
      )}
    </div>
  );
}
