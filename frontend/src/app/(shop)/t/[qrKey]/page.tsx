import type { Metadata } from "next";
import Link from "next/link";
import { QrCode, Store } from "lucide-react";
import { BranchMenu } from "@/components/shop/BranchMenu";
import { IconCircle } from "@/components/ui/IconCircle";
import { NotFound, publicApi } from "@/lib/server";
import type { MenuCategory, PublicBranch } from "@/lib/shop";

type Data = { table: { label: string; key: string }; branch: PublicBranch; categories: MenuCategory[] };

export const metadata: Metadata = { title: "Order at your table", robots: { index: false } };
// a table's code can be renewed at any moment: always ask
export const dynamic = "force-dynamic";

/** What a table's QR code opens: its branch's menu, with the table already chosen. */
export default async function TablePage({ params }: { params: Promise<{ qrKey: string }> }) {
  const { qrKey } = await params;
  let data: Data | null = null;
  let message = "This QR code does not open a table any more. Ask a waiter.";
  try {
    data = await publicApi<Data>(`/tables/${encodeURIComponent(qrKey)}`, { revalidate: 0 });
  } catch (err) {
    if (!(err instanceof NotFound)) message = "The menu could not be loaded. Check your connection and scan again.";
  }
  if (!data) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-16 text-center">
        <IconCircle icon={QrCode} size="2xl" tone="warning" />
        <h1 className="mt-4 text-xl font-semibold text-ink">This table&apos;s code did not work</h1>
        <p className="mt-1.5 text-[15px] text-muted">{message}</p>
        <Link href="/order" className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand pr-5 pl-1.5 font-semibold text-on-brand">
          <IconCircle icon={Store} size="md" tone="inherit" /> See the branches
        </Link>
      </div>
    );
  }
  return <BranchMenu branch={data.branch} categories={data.categories} table={data.table} />;
}
