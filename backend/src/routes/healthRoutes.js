import express from "express";
import { pingDb } from "../db/pool.js";
import { asyncHandler } from "../utils/http.js";

const router = express.Router();

// GET /health
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const database = await pingDb().catch(() => false);
    res.status(database ? 200 : 503).json({ status: database ? "ok" : "degraded", database });
  }),
);

export default router;
