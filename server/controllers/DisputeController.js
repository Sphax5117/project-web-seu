import crypto from "node:crypto";
import { pool, withTransaction } from "../config/db.js";
import { SEUCampusPayAdapter } from "../adapters/SEUCampusPayAdapter.js";
import { AuditLogger } from "../services/AuditLogger.js";
import { socketHub } from "../services/SocketHub.js";
import { systemTimer } from "../services/SystemTimer.js";

/**
 * DisputeController (UML Control Class — UC-05 Alt Flow & UC-06 Arbitrate Dispute)
 */
export const DisputeController = {
  async openDispute(req, res, next) {
    try {
      const { id } = req.params;
      const { reason, evidencePhotoUrl } = req.body || {};
      if (!reason || !evidencePhotoUrl) {
        return res.status(400).json({
          error: "Please describe the problem and upload a photo as dispute evidence.",
        });
      }

      const outcome = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = rows[0];
        if (order.student_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the ordering student can open a dispute."), {
            status: 403,
          });
        }
        if (order.status !== "DELIVERED_PENDING_CONFIRMATION") {
          throw Object.assign(
            new Error("Disputes can only be opened during the 15-minute confirmation window."),
            { status: 400 }
          );
        }

        systemTimer.cancelTimer(order.order_id);
        await SEUCampusPayAdapter.freezeEscrow(conn, order.order_id);

        const disputeId = `DSP-${crypto.randomInt(1000, 9999)}`;
        await conn.query(
          `INSERT INTO sys_dispute (dispute_id, order_id, reason, evidence_photo_url, status)
           VALUES (?, ?, ?, ?, 'OPEN')`,
          [disputeId, order.order_id, reason.trim(), evidencePhotoUrl]
        );

        await conn.query(
          `UPDATE sys_order
           SET status = 'DISPUTED', timer_type = NULL, timer_expires_at = NULL
           WHERE order_id = ?`,
          [order.order_id]
        );

        await AuditLogger.logEvent(
          conn,
          "DISPUTE",
          disputeId,
          "DISPUTE_OPENED",
          `Buyer froze escrow on order ${order.order_id}. Reason: ${reason.trim()}`
        );
        return { order, disputeId };
      });

      socketHub.emitOrderUpdated(id, {
        status: "DISPUTED",
        studentId: outcome.order.student_id,
        runnerId: outcome.order.runner_id,
      });
      socketHub.emitDisputeUpdated({ action: "DISPUTE_OPENED", disputeId: outcome.disputeId, orderId: id });

      return res.status(201).json({ ok: true, disputeId: outcome.disputeId });
    } catch (err) {
      return next(err);
    }
  },

  async listDisputes(_req, res, next) {
    try {
      const [rows] = await pool.query(
        `SELECT d.*,
                o.total_food_cost, o.delivery_fee, o.status AS order_status, o.drop_off_preference,
                b.pseudonym AS buyer_pseudonym, b.seu_id AS buyer_seu_id, b.real_name AS buyer_real_name,
                r.pseudonym AS runner_pseudonym, r.seu_id AS runner_seu_id, r.real_name AS runner_real_name,
                s.stall_name, c.canteen_name,
                l.dorm_cluster, l.building_number, l.room_number,
                e.transaction_id, e.total_held_amount, e.escrow_status,
                p.payment_receipt_photo_url, p.drop_off_photo_url,
                cs.session_id AS chat_session_id
         FROM sys_dispute d
         JOIN sys_order o ON d.order_id = o.order_id
         JOIN sys_campus_user b ON o.student_id = b.user_id
         LEFT JOIN sys_campus_user r ON o.runner_id = r.user_id
         JOIN sys_stall s ON o.stall_id = s.stall_id
         JOIN sys_canteen c ON s.canteen_id = c.canteen_id
         JOIN sys_campus_location l ON o.location_id = l.location_id
         LEFT JOIN sys_escrow_transaction e ON o.order_id = e.order_id
         LEFT JOIN sys_delivery_proof p ON o.order_id = p.order_id
         LEFT JOIN sys_chat_session cs ON o.order_id = cs.order_id
         ORDER BY FIELD(d.status, 'OPEN', 'RESOLVED'), d.created_at DESC`
      );

      const disputes = [];
      for (const d of rows) {
        let chatLogs = [];
        if (d.chat_session_id) {
          const [msgs] = await pool.query(
            `SELECT message_id, sender_pseudonym, sender_role, content, sent_at
             FROM sys_chat_message WHERE session_id = ? ORDER BY sent_at ASC`,
            [d.chat_session_id]
          );
          chatLogs = msgs;
        }
        disputes.push({
          disputeId: d.dispute_id,
          orderId: d.order_id,
          status: d.status,
          reason: d.reason,
          evidencePhotoUrl: d.evidence_photo_url,
          resolutionDecision: d.resolution_decision,
          createdAt: d.created_at,
          resolvedAt: d.resolved_at,
          stallName: d.stall_name,
          canteenName: d.canteen_name,
          dropOffAddress: `${d.dorm_cluster.replace(/ Cluster$/, "")} Bldg ${d.building_number}, Room ${d.room_number} (${d.drop_off_preference})`,
          buyer: {
            pseudonym: d.buyer_pseudonym,
            seuId: d.buyer_seu_id,
            realName: d.buyer_real_name,
          },
          runner: d.runner_seu_id
            ? {
                pseudonym: d.runner_pseudonym,
                seuId: d.runner_seu_id,
                realName: d.runner_real_name,
              }
            : null,
          escrow: {
            transactionId: d.transaction_id,
            totalHeldAmount: Number(d.total_held_amount || 0),
            escrowStatus: d.escrow_status,
          },
          receiptPhotoUrl: d.payment_receipt_photo_url,
          dropOffPhotoUrl: d.drop_off_photo_url,
          chatLogs,
        });
      }

      return res.json({ disputes });
    } catch (err) {
      return next(err);
    }
  },

  async resolveDispute(req, res, next) {
    try {
      const { disputeId } = req.params;
      const { decision, note } = req.body || {};

      const outcome = await withTransaction(async (conn) => {
        const [disputes] = await conn.query(
          "SELECT * FROM sys_dispute WHERE dispute_id = ? FOR UPDATE",
          [String(disputeId)]
        );
        if (!disputes.length) {
          throw Object.assign(new Error("Dispute case not found."), { status: 404 });
        }
        const dispute = disputes[0];
        if (dispute.status === "RESOLVED") {
          throw Object.assign(new Error("This dispute is already resolved."), { status: 400 });
        }

        const [orders] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [dispute.order_id]
        );
        const order = orders[0];

        const settlement = await SEUCampusPayAdapter.settleDispute(
          conn,
          order.order_id,
          order.student_id,
          order.runner_id,
          decision
        );

        const decisionLabel = note ? `${decision} (${note.trim()})` : decision;

        await conn.query(
          `UPDATE sys_dispute
           SET status = 'RESOLVED', admin_id = ?, resolution_decision = ?, resolved_at = NOW()
           WHERE dispute_id = ?`,
          [req.user.user_id, decisionLabel, dispute.dispute_id]
        );

        await conn.query("UPDATE sys_order SET status = 'COMPLETED' WHERE order_id = ?", [
          order.order_id,
        ]);
        await conn.query("UPDATE sys_chat_session SET is_active = FALSE WHERE order_id = ?", [
          order.order_id,
        ]);

        await AuditLogger.logEvent(
          conn,
          "DISPUTE",
          dispute.dispute_id,
          "DISPUTE_RESOLVED",
          `Admin ${req.user.seu_id} resolved ${dispute.dispute_id} with ${decisionLabel}. Buyer ¥${settlement.buyerShare.toFixed(2)}, Runner ¥${settlement.runnerShare.toFixed(2)}.`
        );

        return { order, dispute, settlement };
      });

      socketHub.emitOrderUpdated(outcome.order.order_id, {
        status: "COMPLETED",
        studentId: outcome.order.student_id,
        runnerId: outcome.order.runner_id,
        reason: "DISPUTE_RESOLVED",
      });
      if (outcome.settlement.newStudentBalance !== null) {
        socketHub.emitBalanceUpdated(
          outcome.order.student_id,
          outcome.settlement.newStudentBalance
        );
      }
      if (outcome.order.runner_id && outcome.settlement.newRunnerBalance !== null) {
        socketHub.emitBalanceUpdated(
          outcome.order.runner_id,
          outcome.settlement.newRunnerBalance
        );
      }
      socketHub.emitDisputeUpdated({ action: "DISPUTE_RESOLVED", disputeId });

      return res.json({ ok: true, settlement: outcome.settlement });
    } catch (err) {
      return next(err);
    }
  },
};
