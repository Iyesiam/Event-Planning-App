"use client";

import type { LucideIcon } from "lucide-react";
import { Check, Eye, Info, Monitor, Moon, Palette, Plus, RotateCcw, Settings, Sun, SunMoon } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Badge, UserStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, Note } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ACCENTS, DEFAULT_APPEARANCE } from "@/lib/appearance";
import type { Mode } from "@/lib/appearance";
import { cn } from "@/lib/cn";

const MODE_OPTIONS: { id: Mode; name: string; hint: string; icon: LucideIcon }[] = [
  { id: "light", name: "Light", hint: "Bright surfaces, dark text", icon: Sun },
  { id: "dark", name: "Dark", hint: "Dark surfaces, light text", icon: Moon },
  { id: "system", name: "System", hint: "Follows this device", icon: Monitor },
];

/** A radio styled as a selectable pill-card; the native input stays for keyboard and screen readers. */
function Choice({
  name,
  checked,
  onChange,
  label,
  hint,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer items-center gap-3 rounded-[22px] border p-3 transition-colors",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
        checked ? "border-ink bg-subtle" : "border-line hover:border-faint",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      {checked && <IconCircle icon={Check} size="sm" tone="ink" />}
    </label>
  );
}

export default function SettingsPage() {
  const { mode, accent, dark, setMode, setAccent, reset } = useTheme();
  const toast = useToast();
  const isDefault = mode === DEFAULT_APPEARANCE.mode && accent === DEFAULT_APPEARANCE.accent;

  return (
    <>
      <PageHeader
        icon={Settings}
        title="Settings"
        subtitle="Choose how Servia looks for you. Changes apply straight away."
        actions={
          <Button
            variant="secondary"
            icon={RotateCcw}
            disabled={isDefault}
            onClick={() => {
              reset();
              toast.success("Appearance reset to the default");
            }}
          >
            Reset to default
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-4">
          <Card className="p-6">
            <CardHeader icon={SunMoon} title="Mode" hint={`Light or dark. Showing ${dark ? "dark" : "light"} right now.`} />
            <fieldset className="mt-5">
              <legend className="sr-only">Colour mode</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {MODE_OPTIONS.map((option) => (
                  <Choice
                    key={option.id}
                    name="mode"
                    checked={mode === option.id}
                    onChange={() => setMode(option.id)}
                    label={option.name}
                    hint={option.hint}
                  >
                    <IconCircle icon={option.icon} size="xl" tone={mode === option.id ? "ink" : "subtle"} />
                  </Choice>
                ))}
              </div>
            </fieldset>
          </Card>

          <Card className="p-6">
            <CardHeader icon={Palette} title="Accent colour" hint="Used for main buttons, links, highlights and charts." />
            <fieldset className="mt-5">
              <legend className="sr-only">Accent colour</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ACCENTS.map((option) => (
                  <Choice
                    key={option.id}
                    name="accent"
                    checked={accent === option.id}
                    onChange={() => setAccent(option.id)}
                    label={option.name}
                  >
                    {/* data-accent scopes --color-brand to this swatch */}
                    <span data-accent={option.id} className="size-10 shrink-0 rounded-full bg-brand" aria-hidden />
                  </Choice>
                ))}
              </div>
            </fieldset>
          </Card>

          <Note icon={Info}>
            These choices are saved in this browser only. On another device or browser you will see the default until you
            choose again.
          </Note>
        </div>

        <Card className="self-start p-6">
          <CardHeader icon={Eye} title="Preview" hint="How the main pieces look with your choices." />
          <div className="mt-5 space-y-4 rounded-panel bg-canvas p-4">
            <div className="flex flex-wrap gap-2">
              <Button icon={Plus}>Primary</Button>
              <Button variant="secondary" icon={Settings}>
                Secondary
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge icon={Palette} tone="brand">Accent</Badge>
              <UserStatusBadge status="active" />
              <UserStatusBadge status="pending" />
              <UserStatusBadge status="suspended" />
            </div>
            <div className="rounded-panel bg-surface p-4 shadow-card">
              <p className="text-sm font-semibold text-ink">A card on the page</p>
              <p className="mt-1 text-sm text-muted">
                Secondary text, and <span className="font-semibold text-brand-strong">a link in the accent colour</span>.
              </p>
              <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden>
                {[40, 65, 50, 85, 60, 100, 75].map((height, index) => (
                  <span key={index} className="w-4 rounded-t-[4px] bg-brand" style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
