"use client";

import { useState } from "react";
import { Bell, BellOff, ClipboardList, LayoutGrid, ReceiptText, Store } from "lucide-react";
import { RequireAnyPermission } from "@/components/auth/AuthProvider";
import { BranchScopePicker, useNow } from "@/components/orders/OrderBits";
import { OrdersBoard } from "@/components/orders/OrdersBoard";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { PauseControl } from "@/components/orders/PauseControl";
import { SummaryTiles } from "@/components/orders/SummaryTiles";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { useLiveOrders, useOrderSound } from "@/components/orders/useLiveOrders";
import { useOrderActions } from "@/components/orders/useOrderActions";
import { IconButton } from "@/components/ui/Button";
import { Note } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { timeInWords } from "@/lib/hours";
import { P } from "@/lib/permissions";

type View = "board" | "all";

function OrdersPage() {
  const scope = useBranchScope();
  const sound = useOrderSound();
  const [view, setView] = useState<View>("board");
  const live = useLiveOrders({ branchId: scope.branchId, enabled: scope.ready && !scope.noBranch && view === "board", sound: sound.on });
  const actions = useOrderActions((detail) => live.replace(detail.order));
  const now = useNow();

  if (scope.noBranch) {
    return (
      <>
        <PageHeader icon={ReceiptText} title="Orders" />
        <EmptyState icon={Store} title="You are not in a branch yet" hint="Ask head office to put you in a branch; its orders then appear here." />
      </>
    );
  }

  return (
    <>
      <PageHeader
        icon={ReceiptText}
        title="Orders"
        subtitle={scope.branchName ?? "Every branch"}
        actions={
          <>
            <BranchScopePicker headOffice={scope.headOffice} branches={scope.branches} branchId={scope.branchId} branchName={scope.branchName} onChange={scope.setBranchId} />
            {scope.branchId && <PauseControl branchId={scope.branchId} branchName={scope.branchName} />}
            <IconButton label={sound.on ? "Sound on for new orders: turn off" : "Sound off: turn on"} icon={sound.on ? Bell : BellOff} tone="surface" onClick={sound.toggle} aria-pressed={sound.on} />
          </>
        }
      />

      <div className="space-y-5">
        <SummaryTiles summary={live.summary} />
        <div className="flex flex-wrap items-center gap-3">
          <Tabs<View>
            label="What to show"
            value={view}
            onChange={setView}
            options={[
              { id: "board", label: "Board", icon: LayoutGrid, count: live.orders?.length },
              { id: "all", label: "All orders", icon: ClipboardList },
            ]}
          />
          {view === "board" && live.checkedAt && (
            <p className="ml-auto flex items-center gap-1.5 text-xs text-muted">
              <span className="size-2 rounded-full bg-success" aria-hidden /> Updates by itself · checked {timeInWords(live.checkedAt)}
            </p>
          )}
        </div>
        {view === "board" && live.error && (
          <Note icon={ReceiptText} tone="warning">
            Could not refresh the board: {live.error}. It tries again by itself.
          </Note>
        )}
        {view === "board" ? (
          <OrdersBoard orders={live.orders} now={now} fresh={live.fresh} showBranch={!scope.branchId} onMove={(o, s) => actions.move(o, s)} />
        ) : (
          <OrdersTable branchId={scope.branchId} showBranch={!scope.branchId} />
        )}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.WORK_ORDERS, P.MANAGE_ORDERS]}>
      <OrdersPage />
    </RequireAnyPermission>
  );
}
