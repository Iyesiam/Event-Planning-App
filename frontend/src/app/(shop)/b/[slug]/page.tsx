import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BranchMenu } from "@/components/shop/BranchMenu";
import { NotFound, publicApi } from "@/lib/server";
import type { MenuCategory, PublicBranch } from "@/lib/shop";

type Data = { branch: PublicBranch; categories: MenuCategory[] };

// the menu changes (sold out, prices): never older than 15 seconds
export const revalidate = 15;

async function load(slug: string): Promise<Data> {
  try {
    return await publicApi<Data>(`/branches/${encodeURIComponent(slug)}`, { revalidate: 15 });
  } catch (err) {
    if (err instanceof NotFound) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { branch } = await load(slug);
    return { title: `${branch.name}: menu` };
  } catch {
    return { title: "Menu" };
  }
}

export default async function BranchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { branch, categories } = await load(slug);
  return <BranchMenu branch={branch} categories={categories} />;
}
