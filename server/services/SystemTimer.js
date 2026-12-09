import { pool, withTransaction } from "../config/db.js";
import { SEUCampusPayAdapter } from "../adapters/SEUCampusPayAdapter.js";
import { AuditLogger } from "./AuditLogger.js";
import { socketHub } from "./SocketHub.js";

/**
 * SystemTimer (UML Active Singleton)
 * Coordinates 90-second sold-out buyer reply timeouts and 15-minute delivery confirmation timeouts.
 */
class SystemTimer {
  constructor() {
    this.timers = new Map();
  }

  cancelTimer(orderId) {
    const key = String(orderId);
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(key);
    }
  }

  startSoldOutTimer90s(orderId, delayMs = 90 * 1000) {
    const key = String(orderId);
    this.cancelTimer(key);
    const timeout = setTimeout(() => {
      this.timers.delete(key);
      this.expireSoldOutOrder(key).catch((err) => {
        console.error(`[SystemTimer] Sold-out timeout error for order ${key}:`, err.message);
      });
    }, delayMs);
    this.timers.set(key, timeout);
  }

  startDeliveryConfirmTimer15m(orderId, delayMs = 15 * 60 * 1000) {
    const key = String(orderId);
    this.cancelTimer(key);
    const timeout = setTimeout(() => {
      this.timers.delete(key);
      this.expireDeliveryConfirmOrder(key).catch((err) => {
        console.error(`[SystemTimer] Confirm timeout error for order ${key}:`, err.message);
      });
    }, delayMs);
    this.timers.set(key, timeout);
  }

  async expireSoldOutOrder(orderId) {
    const result = await withTransaction(async (conn) => {
      const [orders] = await conn.query(
        "SELECT order_id, student_id, runner_id, status FROM sys_order WHERE order_id = ? FOR UPDATE",
        [String(orderId)]
      );
      if (!orders.length || orders[0].status !== "SOLD_OUT_90S") {
        return null;
      }
      const order = orders[0];
      const settlement = await SEUCampusPayAdapter.refundAndCompensate(
        conn,
        order.order_id,
        order.student_id,
        order.runner_id,
        1.5
      );
      await conn.query(
        "UPDATE sys_order SET status = 'CANCELLED', timer_type = NULL, timer_expires_at = NULL WHERE order_id = ?",
        [order.order_id]
      );
      await conn.query("UPDATE sys_chat_session SET is_active = FALSE WHERE order_id = ?", [
        order.order_id,
      ]);
      await AuditLogger.logEvent(
        conn,
        "ORDER",
        order.order_id,
        "SOLD_OUT_90S_TIMEOUT",
        `90s timer expired. Refunded buyer ¥${settlement.buyerRefund.toFixed(2)}, paid runner ¥${settlement.walkingFee.toFixed(2)} walking compensation.`
      );
      return { order, settlement };
    });

    if (result) {
      socketHub.emitOrderUpdated(orderId, {
        status: "CANCELLED",
        studentId: result.order.student_id,
        runnerId: result.order.runner_id,
        reason: "SOLD_OUT_90S_TIMEOUT",
      });
      socketHub.emitBalanceUpdated(result.order.student_id, result.settlement.newStudentBalance);
      if (result.order.runner_id && result.settlement.newRunnerBalance !== null) {
        socketHub.emitBalanceUpdated(result.order.runner_id, result.settlement.newRunnerBalance);
      }
    }
    return result;
  }

  async expireDeliveryConfirmOrder(orderId) {
    const result = await withTransaction(async (conn) => {
      const [orders] = await conn.query(
        "SELECT order_id, student_id, runner_id, status FROM sys_order WHERE order_id = ? FOR UPDATE",
        [String(orderId)]
      );
      if (!orders.length || orders[0].status !== "DELIVERED_PENDING_CONFIRMATION") {
        return null;
      }
      const order = orders[0];
      const payout = await SEUCampusPayAdapter.releaseEscrow(conn, order.order_id, order.runner_id);
      await conn.query(
        "UPDATE sys_order SET status = 'COMPLETED', timer_type = NULL, timer_expires_at = NULL WHERE order_id = ?",
        [order.order_id]
      );
      await conn.query("UPDATE sys_chat_session SET is_active = FALSE WHERE order_id = ?", [
        order.order_id,
      ]);
      await AuditLogger.logEvent(
        conn,
        "ORDER",
        order.order_id,
        "CONFIRM_15M_AUTO_RELEASE",
        `15-minute confirmation timer expired. Auto-released ¥${payout.payout.toFixed(2)} to runner.`
      );
      return { order, payout };
    });

    if (result) {
      socketHub.emitOrderUpdated(orderId, {
        status: "COMPLETED",
        studentId: result.order.student_id,
        runnerId: result.order.runner_id,
        reason: "CONFIRM_15M_AUTO_RELEASE",
      });
      socketHub.emitBalanceUpdated(result.order.runner_id, result.payout.newRunnerBalance);
    }
    return result;
  }

  async restoreActiveTimers() {
    try {
      const [rows] = await pool.query(
        `SELECT order_id, status, timer_type, timer_expires_at
         FROM sys_order
         WHERE status IN ('SOLD_OUT_90S', 'DELIVERED_PENDING_CONFIRMATION')
           AND timer_expires_at IS NOT NULL`
      );
      const now = Date.now();
      for (const row of rows) {
        const remainingMs = Math.max(500, new Date(row.timer_expires_at).getTime() - now);
        if (row.status === "SOLD_OUT_90S") {
          this.startSoldOutTimer90s(row.order_id, remainingMs);
        } else if (row.status === "DELIVERED_PENDING_CONFIRMATION") {
          this.startDeliveryConfirmTimer15m(row.order_id, remainingMs);
        }
      }
      if (rows.length > 0) {
        console.log(`[SystemTimer] Restored ${rows.length} active timer(s) from MySQL.`);
      }
    } catch (err) {
      console.warn("[SystemTimer] Could not restore timers on startup:", err.message);
    }
  }
}

export const systemTimer = new SystemTimer();
