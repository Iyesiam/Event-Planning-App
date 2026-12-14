import type { Metadata } from "next";
import { FollowOrder } from "@/components/shop/FollowOrder";

// a private link: never listed by search engines, never sent on to other sites
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ key }, query] = await Promise.all([params, searchParams]);
  return <FollowOrder orderKey={key} isNew={query.new === "1"} />;
}
