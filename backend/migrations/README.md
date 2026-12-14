# Migrations

Plain SQL files, applied in filename order and recorded in the `schema_migrations` table so each runs once. The server applies any new ones itself when it starts; `npm run migrate` does the same on demand.

- Add a new numbered file for every schema change. Never edit a file that has been applied anywhere.
- MySQL commits each DDL statement on its own, so a file that fails halfway leaves its earlier statements in place. Fix the database by hand before re-running.
- Permissions and system roles are not in SQL. They live in `src/config/permissions.js` and the server syncs them into the database each time it starts.
