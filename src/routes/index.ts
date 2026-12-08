import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import ticketRoutes from "../modules/ticket/ticket.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import secTicketRoutes from "../modules/secondary-school-payment-ticket/secondary-school-payment-ticket.routes.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/tickets", ticketRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/secondary-school-payment-ticket", secTicketRoutes);

export default router;
