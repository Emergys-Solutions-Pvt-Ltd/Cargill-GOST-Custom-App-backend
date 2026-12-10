import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import ticketRoutes from "../modules/ticket/ticket.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import adjustmentRoutes from "../modules/adjustment/adjustment.routes.js";
import afPaymentRoutes from "../modules/af-payment/af-payment.routes.js";
import billingRoutes from "../modules/billing/billing.routes.js";
import dailyActionEntryRoutes from "../modules/daily-action-entry/daily-action-entry.routes.js";
import lsgRoutes from "../modules/lsg/lsg.routes.js";
import rtRoutes from "../modules/rt/rt.routes.js";
import secTicketRoutes from "../modules/secondary-school-payment-ticket/secondary-school-payment-ticket.routes.js";
import paymentTicketRoutes from "../modules/payment-ticket/payment-ticket.routes.js";
import dailyActionEntriesRoutes from "../modules/dailyActionEntries/dailyActionEntries.routes.js";
import secondarySchoolPaymentRoutes from "../modules/secondarySchoolPayment/secondarySchoolPayment.routes.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/tickets", ticketRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/adjustment", adjustmentRoutes);
router.use("/af-payment", afPaymentRoutes);
router.use("/billing", billingRoutes);
router.use("/lsg", lsgRoutes);
router.use("/rt", rtRoutes);
router.use("/payment-ticket", paymentTicketRoutes);
// Daily Action Entries: landing (get-data, get-filter-options) and details share one prefix.
router.use("/daily-action-entries", dailyActionEntryRoutes);
router.use("/daily-action-entries", dailyActionEntriesRoutes);
// Secondary School Payment: landing (get-data, get-filter-options) and details share one prefix.
router.use("/secondary-school-payment", secTicketRoutes);
router.use("/secondary-school-payment", secondarySchoolPaymentRoutes);

export default router;
