import type { LucideIcon } from "lucide-react";
import { Boxes, ChartColumn, Contact, Settings, ShieldCheck, Siren, Tags, UsersRound } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  users: UsersRound,
  roles: ShieldCheck,
  reporters: Contact,
  reports: Siren,
  services: Tags,
  statistics: ChartColumn,
  system: Settings,
};

/** The icon for a permission module, e.g. "reports". */
export function moduleIcon(module: string): LucideIcon {
  return ICONS[module] ?? Boxes;
}
