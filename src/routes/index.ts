import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import ticketRoutes from "../modules/ticket/ticket.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import dailyActionEntriesRoutes from "../modules/dailyActionEntries/dailyActionEntries.routes.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/tickets", ticketRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/daily-action-entries", dailyActionEntriesRoutes);

export default router;
