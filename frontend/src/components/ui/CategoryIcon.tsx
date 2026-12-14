import { createElement } from "react";
import { categoryIcon } from "@/lib/shop";

/** A menu category's icon, by its name ("burger", "pizza"…), the plate when unknown. Decorative. */
export function CategoryIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  return createElement(categoryIcon(name), { className, "aria-hidden": true });
}
