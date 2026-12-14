import { withTransaction, placeholders } from "./pool.js";
import { PERMISSIONS, SYSTEM_ROLES, ROLE, permissionFitsTier } from "../config/permissions.js";

/**
 * Syncs the permission catalog and the system roles into the database.
 * Safe to run repeatedly: it never resets permissions an admin has changed on
 * an existing role, except super_admin, which always gets everything.
 */
export async function seedAccessControl(log = () => {}) {
  await withTransaction(async (db) => {
    for (const p of PERMISSIONS) {
      await db.execute(
        `INSERT INTO permissions (name, module, description) VALUES (?, ?, ?) AS new
         ON DUPLICATE KEY UPDATE module = new.module, description = new.description`,
        [p.name, p.module, p.description],
      );
    }

    // Permissions removed from the catalog are removed from the database
    const names = PERMISSIONS.map((p) => p.name);
    const [stale] = await db.execute(
      `SELECT id, name FROM permissions WHERE name NOT IN (${placeholders(names)})`,
      names,
    );
    for (const row of stale) {
      await db.execute("DELETE FROM permissions WHERE id = ?", [row.id]);
      log(`removed permission no longer in the catalog: ${row.name}`);
    }

    const [permissionRows] = await db.execute("SELECT id, name FROM permissions");
    const permissionId = new Map(permissionRows.map((p) => [p.name, p.id]));

    for (const role of SYSTEM_ROLES) {
      const [[existing]] = await db.execute("SELECT id FROM roles WHERE name = ?", [role.name]);
      let roleId = existing?.id;

      if (roleId) {
        await db.execute("UPDATE roles SET is_system = 1, is_active = 1, deleted_at = NULL, tier = ?, description = ? WHERE id = ?", [role.tier, role.description, roleId]);
      } else {
        const [result] = await db.execute(
          "INSERT INTO roles (name, description, tier, is_system) VALUES (?, ?, ?, 1)",
          [role.name, role.description, role.tier],
        );
        roleId = result.insertId;
        log(`created role: ${role.name}`);
      }

      if (role.name === ROLE.SUPER_ADMIN) {
        await db.execute("DELETE FROM role_has_permission WHERE role_id = ?", [roleId]);
        await db.execute(
          `INSERT INTO role_has_permission (role_id, permission_id) VALUES ${role.permissions.map(() => "(?, ?)").join(", ")}`,
          role.permissions.flatMap((name) => [roleId, permissionId.get(name)]),
        );
        continue;
      }

      // Each default once: new ones reach existing installs, removed ones stay removed
      const [given] = await db.execute("SELECT permission_name AS name FROM role_default_grants WHERE role_name = ?", [role.name]);
      const alreadyGiven = new Set(given.map((g) => g.name));
      for (const name of role.permissions.filter((n) => !alreadyGiven.has(n))) {
        await db.execute(
          "INSERT INTO role_has_permission (role_id, permission_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE role_id = role_id",
          [roleId, permissionId.get(name)],
        );
        await db.execute("INSERT INTO role_default_grants (role_name, permission_name) VALUES (?, ?)", [role.name, name]);
        if (existing) log(`granted ${name} to ${role.name}`);
      }
    }

    // Every role keeps only the permissions of its tier (a catalog change can
    // move a permission to another tier; custom roles are held to it too)
    const [held] = await db.execute(
      `SELECT r.id AS roleId, r.name AS roleName, r.tier, p.id AS permissionId, p.name AS permissionName
       FROM role_has_permission rp INNER JOIN roles r ON r.id = rp.role_id INNER JOIN permissions p ON p.id = rp.permission_id`,
    );
    for (const row of held.filter((h) => !permissionFitsTier(h.permissionName, h.tier))) {
      await db.execute("DELETE FROM role_has_permission WHERE role_id = ? AND permission_id = ?", [row.roleId, row.permissionId]);
      log(`removed ${row.permissionName} from ${row.roleName}: outside the ${row.tier} tier`);
    }
  });

}
