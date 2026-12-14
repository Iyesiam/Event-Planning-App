import type { LucideIcon } from "lucide-react";
import {
  Baby,
  Beer,
  CakeSlice,
  Coffee,
  CookingPot,
  CupSoda,
  Drumstick,
  EggFried,
  Fish,
  Flame,
  GlassWater,
  Hamburger,
  IceCreamCone,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  UtensilsCrossed,
  Wine,
  Croissant,
} from "lucide-react";

// What customers see: branches, their menus and their orders (backend
// src/controllers/publicController.js and src/services/customerView.js).

export type Mode = "dine_in" | "pickup" | "delivery";
export type Hours = { weekday: number; opens: string; closes: string }[];

export type BranchState = { open: boolean; paused: boolean; acceptingOrders: boolean; opensAt: string | null; closesAt: string | null; pausedUntil: string | null };

export type PublicBranch = {
  id: number;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  photoUrl: string | null;
  modes: { dineIn: boolean; pickup: boolean; delivery: boolean };
  delivery: { radiusKm: number; fee: number; minOrder: number } | null;
  prepMinutes: number;
  hours: Hours;
  state: BranchState;
};

export type OptionChoice = { id: number; name: string; priceDelta: number };
export type OptionGroup = { id: number; name: string; minChoices: number; maxChoices: number; choices: OptionChoice[] };

export type MenuDish = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  photoUrl: string | null;
  calories: number | null;
  serves: number | null;
  isVegetarian: boolean;
  isSpicy: boolean;
  isFeatured: boolean;
  soldOut: boolean;
  optionGroups: OptionGroup[];
};

export type MenuCategory = { id: number; name: string; icon: string; dishes: MenuDish[] };

export type OrderStep = { key: string; label: string; done: boolean; at: string | null };
export type OrderItem = { name: string; optionsText: string | null; unitPrice: number; quantity: number; lineTotal: number; note: string | null };

/** An order as its customer sees it. */
export type CustomerOrder = {
  reference: string;
  mode: Mode;
  status: string;
  statusLabel: string;
  finished: boolean;
  canCancel: boolean;
  cancelReason: string | null;
  steps: OrderStep[];
  branch: { id: number; name: string; slug: string; phone: string | null; address: string | null };
  tableLabel: string | null;
  scheduledFor: string | null;
  estimatedReadyAt: string | null;
  items: OrderItem[];
  note: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: "counter" | "on_delivery";
  paymentStatus: "unpaid" | "paid" | "refunded";
  deliveryAddress: string | null;
  rider: { name: string; phone: string | null } | null;
  contactName: string | null;
  hasPhone: boolean;
  createdAt: string;
};
export type OrderMessage = { id: number; mine: boolean; author: string; comment: string; createdAt: string };
export type OrderPage = { key: string; order: CustomerOrder; messages: OrderMessage[]; message?: string };

/** The menu prices are in, and orders are charged in */
export const MENU_CURRENCY = "RWF";

/** Matches CATEGORY_ICONS in backend/src/db/menu.js */
export const CATEGORY_ICON: Record<string, LucideIcon> = {
  plate: UtensilsCrossed,
  burger: Hamburger,
  pizza: Pizza,
  chicken: Drumstick,
  fish: Fish,
  salad: Salad,
  soup: Soup,
  rice: CookingPot,
  sandwich: Sandwich,
  coffee: Coffee,
  drink: GlassWater,
  juice: CupSoda,
  beer: Beer,
  wine: Wine,
  dessert: CakeSlice,
  cake: CakeSlice,
  icecream: IceCreamCone,
  breakfast: Croissant,
  kids: Baby,
  grill: Flame,
};
export const categoryIcon = (icon: string | null | undefined): LucideIcon => CATEGORY_ICON[icon ?? ""] ?? UtensilsCrossed;
export const BreakfastIcon = EggFried;

export const MODE_LABEL: Record<Mode, string> = { dine_in: "At the table", pickup: "Pick-up", delivery: "Delivery" };

/** A dish the landing page shows off: its lowest price, and the branches (by slug) that serve it now. */
export type HighlightDish = {
  id: number;
  name: string;
  description: string | null;
  categoryIcon: string | null;
  calories: number | null;
  serves: number | null;
  isVegetarian: boolean;
  isSpicy: boolean;
  isFeatured: boolean;
  price: number;
  photoUrl: string | null;
  sold: number;
  branchSlugs: string[];
};
