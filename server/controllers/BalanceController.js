import { pool, withTransaction } from "../config/db.js";
import { AuditLogger } from "../services/AuditLogger.js";
import { socketHub } from "../services/SocketHub.js";

export const BalanceController = {
  async getBalanceSummary(req, res, next) {
    try {
      const userId = req.user.user_id;
      const isAdmin = req.user.role === "ADMIN";

      const whereClause = isAdmin ? "1=1" : "(o.student_id = ? OR o.runner_id = ?)";
      const params = isAdmin ? [] : [userId, userId];

      const [transactions] = await pool.query(
        `SELECT e.transaction_id, e.order_id, e.total_held_amount, e.compensation_amount,
                e.escrow_status, e.held_at, e.released_at,
                o.student_id, o.runner_id, o.status AS order_status,
                o.total_food_cost, o.delivery_fee,
                s.stall_name, c.canteen_name
         FROM sys_escrow_transaction e
         JOIN sys_order o ON e.order_id = o.order_id
         JOIN sys_stall s ON o.stall_id = s.stall_id
         JOIN sys_canteen c ON s.canteen_id = c.canteen_id
         WHERE ${whereClause}
         ORDER BY e.held_at DESC
         LIMIT 25`,
        params
      );

      let heldTotal = 0;
      let frozenTotal = 0;
      let settledTotal = 0;

      for (const tx of transactions) {
        const amt = Number(tx.total_held_amount);
        if (tx.escrow_status === "HELD") heldTotal += amt;
        if (tx.escrow_status === "FROZEN") frozenTotal += amt;
        if (tx.escrow_status === "RELEASED") {
          if (req.user.role === "RUNNER" && tx.runner_id === userId) {
            settledTotal += amt;
          } else if (req.user.role === "ORDERING_STUDENT" && tx.student_id === userId) {
            settledTotal += amt;
          } else if (isAdmin) {
            settledTotal += amt;
          }
        }
        if (
          tx.escrow_status === "REFUNDED" &&
          req.user.role === "RUNNER" &&
          tx.runner_id === userId
        ) {
          settledTotal += Number(tx.compensation_amount || 0);
        }
      }

      const [auditLogs] = await pool.query(
        "SELECT log_id, entity_type, entity_id, event_action, details, created_at FROM sys_audit_log ORDER BY created_at DESC LIMIT 12"
      );

      return res.json({
        balance: Number(req.user.balance),
        heldTotal: Number(heldTotal.toFixed(2)),
        frozenTotal: Number(frozenTotal.toFixed(2)),
        settledTotal: Number(settledTotal.toFixed(2)),
        transactions: transactions.map((tx) => ({
          transactionId: tx.transaction_id,
          orderId: tx.order_id,
          totalHeldAmount: Number(tx.total_held_amount),
          compensationAmount: Number(tx.compensation_amount),
          escrowStatus: tx.escrow_status,
          orderStatus: tx.order_status,
          foodCost: Number(tx.total_food_cost),
          deliveryFee: Number(tx.delivery_fee),
          stallName: tx.stall_name,
          canteenName: tx.canteen_name,
          heldAt: tx.held_at,
          releasedAt: tx.released_at,
          direction: tx.runner_id === userId ? "INCOMING" : "OUTGOING",
        })),
        auditLogs: auditLogs.map((l) => ({
          logId: l.log_id,
          entityType: l.entity_type,
          entityId: l.entity_id,
          eventAction: l.event_action,
          details: l.details,
          createdAt: l.created_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  async topUp(req, res, next) {
    try {
      const amount = Number(req.body?.amount || 0);
      if (![20, 50, 100].includes(amount)) {
        return res.status(400).json({ error: "Select a valid top-up amount (¥20, ¥50, or ¥100)." });
      }

      const nextBalance = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
          [req.user.user_id]
        );
        const updated = Number((Number(rows[0].balance) + amount).toFixed(2));
        await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
          updated,
          req.user.user_id,
        ]);
        await AuditLogger.logEvent(
          conn,
          "CAMPUS_CARD",
          req.user.seu_id,
          "CARD_TOP_UP",
          `Topped up SEU Campus Card by +¥${amount.toFixed(2)}. New balance: ¥${updated.toFixed(2)}.`
        );
        return updated;
      });

      socketHub.emitBalanceUpdated(req.user.user_id, nextBalance);
      return res.json({ balance: nextBalance });
    } catch (err) {
      return next(err);
    }
  },
};
