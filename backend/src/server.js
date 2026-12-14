// Database changes first: apply any migrations not yet run (migrations/*.sql,
// once each, in order), so code that needs a new table or column never meets a
// database without it. A failing migration stops the start, with its error.
// Imported before anything that opens the database pool.
import { migrate } from "./db/migrate.js";
import { env } from "./config/env.js";

const applied = await migrate((line) => console.log(`database: ${line}`));
if (applied) console.log(`database: applied ${applied} migration(s) to ${env.db.name}`);

const { default: app } = await import("./app.js");
const { seedAccessControl } = await import("./db/seed.js");

// The permission catalog and the system roles live in code: copy them into the
// database before serving, so a fresh install needs no setup step and a new
// release brings its permissions with it. The first person to sign up then
// becomes the super admin (see authController.register).
await seedAccessControl((line) => console.log(`access control: ${line}`));

// Photos that no record claimed within a day are removed
const { startUploadSweeper } = await import("./services/uploads.js");
startUploadSweeper();

app.listen(env.port, () => {
  console.log(`Gather API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});
