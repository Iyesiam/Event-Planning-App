import authRoutes from "./authRoutes.js";
import adminRoutes from "./adminRoutes.js";
import categoryRoutes from "./categoryRoutes.js";
import checkinRoutes from "./checkinRoutes.js";
import eventRoutes from "./eventRoutes.js";
import healthRoutes from "./healthRoutes.js";
import meRoutes from "./meRoutes.js";
import organiserRoutes from "./organiserRoutes.js";
import publicRoutes from "./publicRoutes.js";

export { authRoutes, healthRoutes, publicRoutes };

// Every router whose routes must each declare a permission (test/rbac.test.js
// checks this). The more specific paths come first, so each request is
// authenticated once.
export const guardedRouters = {
  "/me": meRoutes,
  "/admin/events": eventRoutes,
  "/admin/checkin": checkinRoutes,
  "/admin/organisers": organiserRoutes,
  "/admin/categories": categoryRoutes,
  "/admin": adminRoutes,
};
