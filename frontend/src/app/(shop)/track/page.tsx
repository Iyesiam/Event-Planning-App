import type { Metadata } from "next";
import { FindOrder } from "@/components/shop/FindOrder";

export const metadata: Metadata = { title: "Find your order" };

export default function TrackPage() {
  return <FindOrder />;
}
