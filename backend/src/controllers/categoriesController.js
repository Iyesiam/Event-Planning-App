import { createCategory, deleteCategory, findCategory, listCategories, updateCategory } from "../db/events.js";
import { HttpError } from "../utils/http.js";
import { parseFlag, parseId, parseInteger, parseText } from "../utils/validate.js";

// Mounted at /admin/categories: the admins keep the list organisers choose from.

const ICON_RE = /^[a-z0-9-]{1,40}$/;

function parseForm(body, current) {
  const icon = String(body.icon ?? current?.icon ?? "calendar").trim();
  if (!ICON_RE.test(icon)) throw new HttpError(400, "Choose an icon");
  return {
    name: parseText(body.name ?? current?.name, "The name", { min: 2, max: 80 }),
    icon,
    sortOrder: parseInteger(body.sortOrder ?? current?.sortOrder, "The order", { min: 0, max: 1000, fallback: 0 }),
    isActive: parseFlag(body.isActive, current?.isActive ?? true),
  };
}

// GET /admin/categories — the turned-off ones too
export async function getCategories(req, res) {
  res.json({ categories: await listCategories({ activeOnly: false }) });
}

// POST /admin/categories { name, icon, sortOrder?, isActive? }
export async function addCategory(req, res) {
  const id = await createCategory(parseForm(req.body, null));
  res.status(201).json({ message: "Category added", category: await findCategory(id) });
}

async function load(req) {
  const category = await findCategory(parseId(req.params.id, "category id"));
  if (!category) throw new HttpError(404, "Category not found");
  return category;
}

// PUT /admin/categories/:id
export async function editCategory(req, res) {
  const category = await load(req);
  const fields = parseForm(req.body, category);
  await updateCategory(category.id, fields);
  res.json({ message: "Category saved", category: await findCategory(category.id) });
}

// DELETE /admin/categories/:id — its events stay, without a category
export async function removeCategory(req, res) {
  const category = await load(req);
  await deleteCategory(category.id);
  res.json({ message: "Category deleted" });
}
