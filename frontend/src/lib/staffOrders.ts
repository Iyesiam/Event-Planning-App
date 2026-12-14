import type { LucideIcon } from "lucide-react";
import { Ban, Bike, CheckCheck, ChefHat, CircleCheck, Inbox, PackageCheck } from "lucide-react";
import type { Mode, OrderItem } from "./shop";

// The staff side of orders: what the board, the kitchen and the deliveries show.

export type OrderStatus = "placed" | "accepted" | "preparing" | "ready" | "on_the_way" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export type StaffOrder = {
  id: number;
  reference: string;
  branchId: number;
  branchName: string;
  mode: Mode;
  tableId: number | null;
  tableLabel: string | null;
  customerId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  note: string | null;
  scheduledFor: string | null;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: "counter" | "on_delivery";
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  paidByName: string | null;
  riderId: number | null;
  riderName: string | null;
  riderPhone: string | null;
  estimatedReadyAt: string | null;
  acceptedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  lastUpdateByName: string | null;
  createdAt: string;
  updatedAt: string;
  items: (OrderItem & { id: number; dishId: number | null })[];
};

export type OrderUpdate = {
  id: number;
  authorId: number | null;
  authorName: string | null;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus | null;
  comment: string;
  internal: boolean;
  fromCustomer: boolean;
  createdAt: string;
};

export type OrderDetail = { order: StaffOrder; updates: OrderUpdate[]; nextSteps: OrderStatus[]; message?: string };
export type OrderList = { orders: StaffOrder[]; total: number; page: number; limit: number; pages: number };
export type OrderSummary = {
  placed: number;
  inKitchen: number;
  ready: number;
  onTheWay: number;
  today: number;
  completedToday: number;
  takenToday: number;
  unpaidOpen: number;
};

/** The steps each kind of order goes through (as the API's FLOW). */
export const FLOW: Record<Mode, OrderStatus[]> = {
  dine_in: ["placed", "accepted", "preparing", "ready", "completed"],
  pickup: ["placed", "accepted", "preparing", "ready", "completed"],
  delivery: ["placed", "accepted", "preparing", "ready", "on_the_way", "completed"],
};

export const FINISHED: OrderStatus[] = ["completed", "cancelled"];

/**
 * How a status looks to staff. Green, amber and red are for state only:
 * waiting for someone is amber, ready to go is green, cancelled is red;
 * in hand is the accent.
 */
export const STATUS_LOOK: Record<OrderStatus, { label: string; icon: LucideIcon; tone: "warning" | "brand" | "success" | "neutral" | "danger" }> = {
  placed: { label: "New", icon: Inbox, tone: "warning" },
  accepted: { label: "Accepted", icon: CircleCheck, tone: "brand" },
  preparing: { label: "Preparing", icon: ChefHat, tone: "brand" },
  ready: { label: "Ready", icon: PackageCheck, tone: "success" },
  on_the_way: { label: "On the way", icon: Bike, tone: "brand" },
  completed: { label: "Done", icon: CheckCheck, tone: "neutral" },
  cancelled: { label: "Cancelled", icon: Ban, tone: "danger" },
};

/** "Served", "Collected" or "Delivered": what done means for this order. */
export const doneLabel = (mode: Mode) => (mode === "dine_in" ? "Served" : mode === "pickup" ? "Collected" : "Delivered");

/** The button that moves an order to `status`, in the words of the person pressing it. */
export function stepLabel(status: OrderStatus, mode: Mode): string {
  switch (status) {
    case "accepted":
      return "Accept";
    case "preparing":
      return "Start preparing";
    case "ready":
      return "Mark ready";
    case "on_the_way":
      return "Send out";
    case "completed":
      return mode === "dine_in" ? "Mark served" : mode === "pickup" ? "Mark collected" : "Mark delivered";
    default:
      return STATUS_LOOK[status].label;
  }
}

/** The usual next step (the first one after the current status), if any. */
export function nextStep(order: Pick<StaffOrder, "mode" | "status">): OrderStatus | null {
  if (FINISHED.includes(order.status)) return null;
  const flow = FLOW[order.mode];
  return flow[flow.indexOf(order.status) + 1] ?? null;
}

/** Whole minutes since a moment. */
export const minutesSince = (iso: string, now = Date.now()) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

/** "just now", "4 min", "1 h 12 min". */
export function ageInWords(iso: string, now = Date.now()): string {
  const m = minutesSince(iso, now);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

/**
 * Whether an open order is running late: new for over 5 minutes, or past the
 * time the customer was told. Orders for later are not late before their time.
 */
export function isLate(order: StaffOrder, now = Date.now()): boolean {
  if (FINISHED.includes(order.status)) return false;
  if (order.scheduledFor && new Date(order.scheduledFor).getTime() > now + 30 * 60_000) return false;
  if (order.status === "placed") return minutesSince(order.createdAt, now) >= 5;
  if (["accepted", "preparing"].includes(order.status) && order.estimatedReadyAt) return new Date(order.estimatedReadyAt).getTime() < now;
  return false;
}

/** Where the order goes: "Table 4", "Pick-up", "Delivery". */
export function whereLabel(order: Pick<StaffOrder, "mode" | "tableLabel">): string {
  return order.mode === "dine_in" ? (order.tableLabel ?? "A table") : order.mode === "pickup" ? "Pick-up" : "Delivery";
}

/** The number of dishes (not lines) in an order. */
export const dishCount = (order: Pick<StaffOrder, "items">) => order.items.reduce((n, i) => n + i.quantity, 0);
