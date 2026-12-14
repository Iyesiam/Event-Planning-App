import type { Metadata } from "next";
import { BranchList } from "@/components/shop/BranchList";
import { publicApi } from "@/lib/server";
import type { PublicBranch } from "@/lib/shop";

export const metadata: Metadata = { title: "Order" };
// whether a branch is open changes through the day: never older than 15 seconds
export const revalidate = 15;

export default async function OrderPage() {
  let branches: PublicBranch[] = [];
  let failed = false;
  try {
    branches = (await publicApi<{ branches: PublicBranch[] }>("/branches", { revalidate: 15 })).branches;
  } catch {
    failed = true;
  }
  return <BranchList branches={branches} failed={failed} />;
}
