"use client";

import { Ban, Banknote, RotateCcw, Undo2 } from "lucide-react";
import { useConfirm } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { STATUS_LOOK, stepLabel } from "@/lib/staffOrders";
import type { OrderDetail, OrderStatus, StaffOrder } from "@/lib/staffOrders";

/**
 * What staff do to an order: move it on, cancel it with a reason the customer
 * reads, take or undo payment, refund, choose the rider, write a note or a
 * reply. Each calls `onChange` with the order as it now is.
 */
export function useOrderActions(onChange: (detail: OrderDetail) => void) {
  const toast = useToast();
  const confirm = useConfirm();

  const send = async (path: string, method: "PUT" | "POST", body: unknown) => {
    const detail = await api<OrderDetail>(path, { method, body });
    onChange(detail);
    toast.success(detail.message ?? "Saved");
    return detail;
  };

  /** Forward to `status` at once: the usual step needs no question. */
  const move = async (order: StaffOrder, status: OrderStatus) => {
    try {
      return await send(`/admin/orders/${order.id}/status`, "PUT", { status });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const cancel = (order: StaffOrder) =>
    confirm({
      title: `Cancel ${order.reference}?`,
      message: "The customer sees the reason on their order's page. This cannot be undone.",
      confirmLabel: "Cancel the order",
      cancelLabel: "Keep it",
      tone: "danger",
      icon: Ban,
      input: { label: "Why (the customer reads it)", placeholder: "e.g. Sorry, we have run out of tilapia today.", required: true },
      action: (reason) => send(`/admin/orders/${order.id}/status`, "PUT", { status: "cancelled", comment: reason }),
    });

  const pay = (order: StaffOrder, status: "paid" | "unpaid" | "refunded") => {
    const words = {
      paid: { title: `Mark ${order.reference} paid?`, message: `${order.total.toLocaleString("en-US")} RWF taken ${order.paymentMethod === "on_delivery" ? "on delivery" : "at the counter"}.`, label: "Mark paid", icon: Banknote, tone: "success" as const },
      unpaid: { title: "Take the payment back?", message: "The order shows as unpaid again.", label: "Mark unpaid", icon: Undo2, tone: "warning" as const },
      refunded: { title: `Refund ${order.reference}?`, message: `Mark that ${order.total.toLocaleString("en-US")} RWF went back to the customer.`, label: "Mark refunded", icon: RotateCcw, tone: "warning" as const },
    }[status];
    return confirm({
      title: words.title,
      message: words.message,
      confirmLabel: words.label,
      tone: words.tone,
      icon: words.icon,
      action: () => send(`/admin/orders/${order.id}/payment`, "PUT", { status }),
    });
  };

  const assignRider = async (order: StaffOrder, userId: number | null) => {
    try {
      return await send(`/admin/orders/${order.id}/rider`, "PUT", { userId });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const write = (order: StaffOrder, comment: string, reply: boolean) => send(`/admin/orders/${order.id}/updates`, "POST", { comment, reply });

  return { move, cancel, pay, assignRider, write, label: stepLabel, look: STATUS_LOOK };
}
