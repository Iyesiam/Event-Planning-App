import type { Metadata } from "next";
import { SavedOrders } from "@/components/shop/SavedOrders";

export const metadata: Metadata = { title: "Your orders" };

export default function OrdersPage() {
  return <SavedOrders />;
}
