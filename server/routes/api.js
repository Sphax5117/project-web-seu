import os from "node:os";
import express from "express";
import { env } from "../config/env.js";
import { requireAuth, requireRole, requireVerified } from "../middleware/auth.js";
import { uploadMiddleware } from "../middleware/upload.js";
import { AuthController } from "../controllers/AuthController.js";
import { CanteenController } from "../controllers/CanteenController.js";
import { OrderController } from "../controllers/OrderController.js";
import { DisputeController } from "../controllers/DisputeController.js";
import { BalanceController } from "../controllers/BalanceController.js";

const router = express.Router();

export function getLanUrls() {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const [iface, list] of Object.entries(interfaces)) {
    for (const addr of list || []) {
      if (addr.family === "IPv4" && !addr.internal) {
        urls.push({
          interface: iface,
          address: addr.address,
          apiUrl: `http://${addr.address}:${env.port}`,
          devUrl: `http://${addr.address}:5174`,
        });
      }
    }
  }
  return urls;
}

// Health & Network Discovery (for two-laptop classroom presentation)
router.get("/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
router.get("/network-info", (_req, res) => {
  res.json({
    port: env.port,
    urls: getLanUrls(),
  });
});

// Authentication & Demo Accounts
router.post("/auth/login", AuthController.login);
router.post("/auth/register", AuthController.register);
router.get("/auth/demo-accounts", AuthController.demoAccounts);
router.get("/auth/me", requireAuth, AuthController.me);

// Canteens & Stalls (Public catalog)
router.get("/canteens", CanteenController.listCanteens);
router.get("/stalls/:id", CanteenController.getStallMenu);

// Photo Uploads (Receipt, Drop-off Proof, Dispute Evidence)
router.post("/uploads", requireAuth, uploadMiddleware.single("photo"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image file provided." });
  }
  return res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// Orders — Ordering Student & Runner Workflows (UC-01 to UC-05)
router.post(
  "/orders",
  requireAuth,
  requireVerified,
  requireRole("ORDERING_STUDENT"),
  OrderController.placeOrder
);
router.get("/orders/mine", requireAuth, OrderController.listMyOrders);
router.get(
  "/orders/available",
  requireAuth,
  requireVerified,
  requireRole("RUNNER"),
  OrderController.listAvailableOrders
);
router.get(
  "/orders/runner/active",
  requireAuth,
  requireRole("RUNNER"),
  OrderController.getRunnerActive
);
router.get("/orders/:id", requireAuth, OrderController.getOrderDetail);

router.post(
  "/orders/:id/cancel",
  requireAuth,
  requireRole("ORDERING_STUDENT"),
  OrderController.cancelOrder
);
router.post(
  "/orders/:id/accept",
  requireAuth,
  requireVerified,
  requireRole("RUNNER"),
  OrderController.acceptOrder
);
router.post(
  "/orders/:id/drop",
  requireAuth,
  requireRole("RUNNER"),
  OrderController.dropOrder
);
router.post(
  "/orders/:id/sold-out",
  requireAuth,
  requireRole("RUNNER"),
  OrderController.reportSoldOut
);
router.post(
  "/orders/:id/substitute",
  requireAuth,
  requireRole("ORDERING_STUDENT"),
  OrderController.substituteSoldOutItem
);
router.post(
  "/orders/:id/pickup",
  requireAuth,
  requireRole("RUNNER"),
  OrderController.confirmPickup
);
router.post(
  "/orders/:id/deliver",
  requireAuth,
  requireRole("RUNNER"),
  OrderController.uploadDropOffProof
);
router.post(
  "/orders/:id/confirm",
  requireAuth,
  requireRole("ORDERING_STUDENT"),
  OrderController.confirmReceipt
);
router.post("/orders/:id/expire-timer", requireAuth, OrderController.expireTimerNow);

// Anonymous Pseudonym Chat
router.get("/orders/:id/messages", requireAuth, OrderController.listMessages);
router.post("/orders/:id/messages", requireAuth, OrderController.sendMessage);

// Disputes (Buyer opens, Admin arbitrates — UC-06)
router.post(
  "/orders/:id/dispute",
  requireAuth,
  requireRole("ORDERING_STUDENT"),
  DisputeController.openDispute
);

// Campus Card Balance & Escrow Ledger
router.get("/balance", requireAuth, BalanceController.getBalanceSummary);
router.post("/balance/topup", requireAuth, BalanceController.topUp);

// Admin Endpoints (UC-06 & verifyUser)
router.get("/admin/users", requireAuth, requireRole("ADMIN"), AuthController.listUsers);
router.post(
  "/admin/users/:userId/verify",
  requireAuth,
  requireRole("ADMIN"),
  AuthController.verifyUser
);
router.get("/admin/disputes", requireAuth, requireRole("ADMIN"), DisputeController.listDisputes);
router.post(
  "/admin/disputes/:disputeId/resolve",
  requireAuth,
  requireRole("ADMIN"),
  DisputeController.resolveDispute
);

export default router;
