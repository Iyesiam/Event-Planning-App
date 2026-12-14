import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

const SIZES = {
  xs: "size-8 text-xs",
  sm: "size-9 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-xl",
};

export function Avatar({
  name,
  size = "md",
  tone = "soft",
}: {
  name: string;
  size?: keyof typeof SIZES;
  tone?: "soft" | "ink";
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        tone === "ink" ? "bg-ink text-on-ink" : "bg-brand-soft text-brand-strong",
        SIZES[size],
      )}
    >
      {initials(name)}
    </span>
  );
}
