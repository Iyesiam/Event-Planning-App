"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bike, ChefHat, ChevronRight, LayoutDashboard, QrCode, ReceiptText, Store } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone } from "@/components/ui/Skeleton";
import { SalesGlance } from "@/components/dashboard/SalesGlance";
import { SummaryTiles } from "@/components/orders/SummaryTiles";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { api, query } from "@/lib/api";
import type { OrderSummary } from "@/lib/staffOrders";
import { firstName, formatDateTime, formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";

type MyOrder = { id: number; reference: string; visitorKey: string; mode: string; status: string; total: number; branchName: string; createdAt: string; lineCount: number };

/** A customer with an account: their orders, each opening its page. */
function CustomerHome() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  useEffect(() => {
    api<{ orders: MyOrder[] }>("/me/orders")
      .then((r) => setOrders(r.orders))
      .catch(() => setOrders([]));
  }, []);
  return (
    <>
      <PageHeader
        icon={LayoutDashboard}
        title={`Hello, ${firstName(user.fullName)}`}
        subtitle="Your orders, and where each one is."
        actions={
          <ButtonLink href="/order" icon={Store}>
            Order
          </ButtonLink>
        }
      />
      <Card className="p-6">
        <CardHeader icon={ReceiptText} title="Your orders" />
        {!orders ? (
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((i) => (
              <Bone key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <p className="mt-4 rounded-panel bg-subtle p-4 text-sm text-muted">You have not ordered while signed in yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/o/${o.visitorKey}`} className="flex items-center gap-3 py-3 hover:text-brand-strong">
                  <IconCircle icon={ReceiptText} size="lg" tone="brand" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {o.branchName} · <span className="font-mono">{o.reference}</span>
                    </span>
                    <span className="block text-xs text-muted">
                      {formatDateTime(o.createdAt)} · {o.lineCount} line{o.lineCount === 1 ? "" : "s"} · {formatMoney(o.total, "RWF")}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

const STAFF_LINKS = [
  { href: "/board", icon: ReceiptText, title: "Orders board", hint: "Accept new orders and move each one along" },
  { href: "/kitchen", icon: ChefHat, title: "Kitchen", hint: "What to cook, oldest first, big enough for the pass" },
  { href: "/deliveries", icon: Bike, title: "Deliveries", hint: "Riders and where each delivery goes, on a map" },
  { href: "/tables", icon: QrCode, title: "Tables and QR codes", hint: "Print a table's code for customers to order" },
];

/** Staff: today at their branch (or every branch, for head office), and the pages they work in. */
function StaffHome() {
  const { user, can } = useAuth();
  const scope = useBranchScope();
  const works = can(P.WORK_ORDERS) || can(P.MANAGE_ORDERS);
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  useEffect(() => {
    if (!works || !scope.ready || scope.noBranch) return;
    const load = () =>
      api<{ summary: OrderSummary }>(`/admin/orders/summary${query({ branchId: scope.branchId ?? undefined })}`, { quiet: true })
        .then((r) => setSummary(r.summary))
        .catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [works, scope.ready, scope.noBranch, scope.branchId]);

  return (
    <>
      <PageHeader icon={LayoutDashboard} title={`Hello, ${firstName(user.fullName)}`} subtitle={scope.branchName ?? (scope.headOffice ? "Head office: every branch" : "Head office")} />
      {works && scope.noBranch && <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">You are not in a branch yet. Ask head office to put you in one; its orders then show here.</p>}
      {works && !scope.noBranch && (
        <div className="space-y-5">
          <SummaryTiles summary={summary} />
          <ul className="hd-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {STAFF_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="group flex h-full items-start gap-3 rounded-card bg-surface p-5 shadow-card transition-transform hover:-translate-y-0.5">
                  <IconCircle icon={l.icon} size="xl" tone="brand" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink group-hover:text-brand-strong">{l.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">{l.hint}</span>
                  </span>
                  <ChevronRight className="mt-2 size-4 text-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {can(P.VIEW_STATISTICS) && (
        <div className="mt-5">
          <SalesGlance branchId={scope.headOffice ? scope.branchId : null} />
        </div>
      )}
      {!works && !can(P.VIEW_STATISTICS) && <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">Your pages are in the menu on the left.</p>}
    </>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  // the super admin holds every permission, ordering included: the tier says who is a customer
  return user.tier === "customer" ? <CustomerHome /> : <StaffHome />;
}
