import type { Hours } from "./shop";

// What head office's pages read and write: categories, dishes, branches.

export type Category = { id: number; name: string; icon: string; sortOrder: number; isActive: boolean; createdAt: string; deletedAt: string | null; dishCount: number };

export type OptionChoiceInput = { id?: number; name: string; priceDelta: number };
export type OptionGroupInput = { id?: number; name: string; minChoices: number; maxChoices: number; choices: OptionChoiceInput[] };

export type AdminDish = {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  description: string | null;
  price: number;
  photoId: number | null;
  photoKey: string | null;
  photoUrl: string | null;
  calories: number | null;
  serves: number | null;
  isVegetarian: boolean;
  isSpicy: boolean;
  isFeatured: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  timesOrdered: number;
  /** Only on GET /admin/menu/dishes/:id */
  optionGroups?: OptionGroupInput[];
};
export type DishList = { dishes: AdminDish[]; total: number; page: number; limit: number; pages: number };

export type BranchDishSetting = {
  id: number;
  name: string;
  categoryName: string;
  basePrice: number;
  branchPrice: number | null;
  photoUrl: string | null;
  isActive: boolean;
  isListed: boolean;
  soldOut: boolean;
  updatedAt: string | null;
};

export type AdminBranch = {
  id: number;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  dineIn: boolean;
  pickup: boolean;
  delivery: boolean;
  deliveryRadiusKm: number | null;
  deliveryFee: number;
  deliveryMinOrder: number;
  prepMinutes: number;
  photoId: number | null;
  photoKey: string | null;
  photoUrl: string | null;
  isActive: boolean;
  pausedUntil: string | null;
  createdAt: string;
  deletedAt: string | null;
  tableCount: number;
  staffCount: number;
  openOrders: number;
  hours: Hours;
  state?: { open: boolean; paused: boolean; acceptingOrders: boolean; opensAt: string | null; closesAt: string | null; pausedUntil: string | null };
};
export type BranchList = { branches: AdminBranch[]; total: number; page: number; limit: number; pages: number };

/** A photo for a form: the one already saved ({ id: its key }), or one just uploaded (with its claim token). */
export type PhotoValue = { id: string; claimToken?: string; url: string } | null;
