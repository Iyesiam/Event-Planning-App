// Applies migrations/*.sql in filename order, once each. Usage: npm run migrate
import { migrate } from "../src/db/migrate.js";
import { env } from "../src/config/env.js";

const count = await migrate(console.log);
console.log(count === 0 ? "database is up to date" : `applied ${count} migration(s) to ${env.db.name}`);
