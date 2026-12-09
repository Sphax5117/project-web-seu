import { SEUCampusPayAdapter } from "../adapters/SEUCampusPayAdapter.js";
import { AuditLogger } from "../services/AuditLogger.js";
import { systemTimer } from "../services/SystemTimer.js";

/**
 * ISoldOutStrategy (UML Strategy Pattern — OCP)
 * Note: Per project requirement, SecondChoiceStrategy is intentionally omitted.
 * Supported strategies: PROMPT_90S and AUTO_CANCEL.
 */

const PromptBuyerStrategy = {
  key: "PROMPT_90S",

  async execute(conn, order, item) {
    await conn.query(
      `UPDATE sys_order
       SET status = 'SOLD_OUT_90S',
           timer_type = 'SOLD_OUT_90S',
           timer_expires_at = DATE_ADD(NOW(), INTERVAL 90 SECOND)
       WHERE order_id = ?`,
      [order.order_id]
    );

    await AuditLogger.logEvent(
      conn,
      "ORDER",
      order.order_id,
      "SOLD_OUT_PROMPT_90S",
      `Runner flagged '${item.item_name}' sold out. Started 90-second buyer replacement timer.`
    );

    return {
      newStatus: "SOLD_OUT_90S",
      startTimer90s: true,
      settlement: null,
    };
  },
};

const AutoCancelStrategy = {
  key: "AUTO_CANCEL",

  async execute(conn, order, item) {
    const settlement = await SEUCampusPayAdapter.refundAndCompensate(
      conn,
      order.order_id,
      order.student_id,
      order.runner_id,
      1.5
    );

    await conn.query(
      `UPDATE sys_order
       SET status = 'CANCELLED',
           timer_type = NULL,
           timer_expires_at = NULL
       WHERE order_id = ?`,
      [order.order_id]
    );

    await conn.query("UPDATE sys_chat_session SET is_active = FALSE WHERE order_id = ?", [
      order.order_id,
    ]);

    await AuditLogger.logEvent(
      conn,
      "ORDER",
      order.order_id,
      "SOLD_OUT_AUTO_CANCEL",
      `Item '${item.item_name}' sold out under AUTO_CANCEL. Refunded buyer ¥${settlement.buyerRefund.toFixed(2)}, compensated runner ¥${settlement.walkingFee.toFixed(2)}.`
    );

    systemTimer.cancelTimer(order.order_id);

    return {
      newStatus: "CANCELLED",
      startTimer90s: false,
      settlement,
    };
  },
};

const STRATEGIES = {
  PROMPT_90S: PromptBuyerStrategy,
  AUTO_CANCEL: AutoCancelStrategy,
};

export function getSoldOutStrategy(strategyKey) {
  return STRATEGIES[strategyKey] || PromptBuyerStrategy;
}
