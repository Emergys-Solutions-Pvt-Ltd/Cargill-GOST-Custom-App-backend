import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import adjustmentRoutes from "../modules/adjustment/adjustment.routes.js";
import afPaymentRoutes from "../modules/af-payment/af-payment.routes.js";
import billingRoutes from "../modules/billing/billing.routes.js";
import dailyActionEntriesRoutes from "../modules/daily-action-entries/daily-action-entries.routes.js";
import lsgRoutes from "../modules/lsg/lsg.routes.js";
import rtRoutes from "../modules/rt/rt.routes.js";
import secondarySchoolPaymentRoutes from "../modules/secondary-school-payment/secondary-school-payment.routes.js";
import paymentTicketRoutes from "../modules/payment-ticket/payment-ticket.routes.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/adjustment", adjustmentRoutes);
router.use("/af-payment", afPaymentRoutes);
router.use("/billing", billingRoutes);
router.use("/lsg", lsgRoutes);
router.use("/rt", rtRoutes);
router.use("/payment-ticket", paymentTicketRoutes);
router.use("/daily-action-entries", dailyActionEntriesRoutes);
router.use("/secondary-school-payment", secondarySchoolPaymentRoutes);

export default router;
