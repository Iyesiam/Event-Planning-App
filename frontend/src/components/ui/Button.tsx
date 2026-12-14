import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

type Variant = "primary" | "dark" | "secondary" | "ghost" | "danger" | "dangerOutline";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  dark: "bg-ink text-on-ink hover:bg-ink/85",
  secondary: "bg-surface text-ink border border-line hover:bg-subtle",
  ghost: "text-ink-2 hover:bg-subtle",
  danger: "bg-danger text-on-danger hover:bg-danger/90",
  dangerOutline: "bg-surface text-danger border border-line hover:bg-danger-soft",
};

// [height and text, padding without an icon, padding with a leading icon circle]
const SIZES: Record<Size, [string, string, string]> = {
  sm: ["h-9 text-sm", "px-4", "pr-4 pl-1.5"],
  md: ["h-11 text-sm", "px-5", "pr-5 pl-2"],
};

function buttonClass(variant: Variant, size: Size, hasIcon: boolean, className?: string) {
  const [box, plain, withIcon] = SIZES[size];
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    VARIANTS[variant],
    box,
    hasIcon ? withIcon : plain,
    className,
  );
}

type Look = {
  variant?: Variant;
  size?: Size;
  /** Shown at the start of the button, in its own circle */
  icon?: LucideIcon;
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & Look & { loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", icon, loading = false, disabled, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, !!icon, className)}
      {...rest}
    >
      {icon ? (
        <IconCircle icon={icon} size={size === "sm" ? "sm" : "md"} tone="inherit" spinning={loading} />
      ) : (
        loading && <Loader2 className="size-4 animate-spin" aria-hidden />
      )}
      {children}
    </button>
  );
});

/** A link that looks like a <Button>. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ComponentProps<typeof Link> & Look) {
  return (
    <Link className={buttonClass(variant, size, !!icon, className)} {...rest}>
      {icon && <IconCircle icon={icon} size={size === "sm" ? "sm" : "md"} tone="inherit" />}
      {children}
    </Link>
  );
}

const ICON_BUTTON =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors " +
  "disabled:pointer-events-none disabled:opacity-40";

const ICON_BUTTON_TONES = {
  plain: "hover:bg-subtle",
  subtle: "bg-subtle hover:bg-line",
  surface: "border border-line bg-surface hover:bg-subtle",
};

type IconButtonLook = {
  /** What screen readers and the tooltip say */
  label: string;
  icon: LucideIcon;
  tone?: keyof typeof ICON_BUTTON_TONES;
};

/** A round, icon-only button: the button is the icon's circle. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & IconButtonLook
>(function IconButton({ label, icon: Icon, tone = "subtle", className, type = "button", ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(ICON_BUTTON, ICON_BUTTON_TONES[tone], className)}
      {...rest}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
});

/** A link that looks like an <IconButton>. */
export function IconLink({
  label,
  icon: Icon,
  tone = "subtle",
  className,
  ...rest
}: Omit<ComponentProps<typeof Link>, "children"> & IconButtonLook) {
  return (
    <Link aria-label={label} title={label} className={cn(ICON_BUTTON, ICON_BUTTON_TONES[tone], className)} {...rest}>
      <Icon className="size-4" aria-hidden />
    </Link>
  );
}
