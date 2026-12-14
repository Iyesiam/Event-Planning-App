"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconButton } from "./Button";
import { IconCircle } from "./IconCircle";

export type MenuAction = {
  label: string;
  icon: LucideIcon;
  onSelect?: () => void;
  href?: string;
  tone?: "default" | "danger";
  /** Draws a divider above this item */
  separated?: boolean;
};

type TriggerProps = {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
};

const ITEM =
  "flex w-full items-center gap-2.5 rounded-full py-1.5 pr-4 pl-1.5 text-left text-sm font-medium outline-none transition-colors";

/**
 * A menu that opens under its trigger. Rendered in a portal so tables and
 * rounded containers never clip it. `children` renders the trigger button.
 */
export function DropdownMenu({
  label,
  actions,
  header,
  children,
}: {
  label: string;
  actions: MenuAction[];
  /** Content above the items, e.g. who is signed in */
  header?: ReactNode;
  children: (trigger: TriggerProps) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !menuRef.current) return;
    const button = buttonRef.current.getBoundingClientRect();
    const menu = menuRef.current.getBoundingClientRect();
    const below = button.bottom + 8;
    const top = below + menu.height > window.innerHeight - 8 ? Math.max(8, button.top - menu.height - 8) : below;
    const left = Math.max(8, Math.min(button.right - menu.width, window.innerWidth - menu.width - 8));
    setPosition({ top, left });
    menuRef.current.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        buttonRef.current?.focus();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
      const index = items.indexOf(document.activeElement as HTMLElement);
      items[(index + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  if (actions.length === 0) return null;

  return (
    <>
      {children({
        ref: buttonRef,
        onClick: () => {
          setPosition(null);
          setOpen((o) => !o);
        },
        "aria-haspopup": "menu",
        "aria-expanded": open,
      })}

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? "visible" : "hidden" }}
            className="fixed z-40 min-w-48 animate-fade rounded-[22px] border border-line bg-surface p-1.5 shadow-pop"
          >
            {header && <div className="mb-1.5 border-b border-line px-3 pt-2 pb-3">{header}</div>}
            {actions.map((action) => {
              const danger = action.tone === "danger";
              const className = cn(
                ITEM,
                danger
                  ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft"
                  : "text-ink-2 hover:bg-subtle focus-visible:bg-subtle",
              );
              const content = (
                <>
                  <IconCircle icon={action.icon} size="md" tone={danger ? "danger" : "subtle"} />
                  {action.label}
                </>
              );
              return (
                <div key={action.label}>
                  {action.separated && <div className="mx-2 my-1.5 h-px bg-line" role="separator" />}
                  {action.href ? (
                    <Link href={action.href} role="menuitem" className={className} onClick={() => setOpen(false)}>
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className={className}
                      onClick={() => {
                        setOpen(false);
                        action.onSelect?.();
                      }}
                    >
                      {content}
                    </button>
                  )}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

/** The "⋯" menu at the end of a table row. */
export function ActionMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  return (
    <DropdownMenu label={label} actions={actions}>
      {(trigger) => <IconButton label={label} icon={Ellipsis} className="size-9" {...trigger} />}
    </DropdownMenu>
  );
}
