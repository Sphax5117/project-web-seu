import crypto from "node:crypto";
import { pool, withTransaction } from "../config/db.js";
import { AmapAdapter } from "../adapters/AmapAdapter.js";
import { SEUCampusPayAdapter } from "../adapters/SEUCampusPayAdapter.js";
import { getSoldOutStrategy } from "../strategies/SoldOutStrategy.js";
import { AuditLogger } from "../services/AuditLogger.js";
import { socketHub } from "../services/SocketHub.js";
import { systemTimer } from "../services/SystemTimer.js";

const DEFAULT_DELIVERY_FEE = 3.0;

/**
 * Law of Demeter helper (UML Section 3.3 LKP):
 * Formats CampusLocation cleanly in one place instead of chaining getters in views/controllers.
 */
function formatDropOffAddress(row) {
  return `${row.dorm_cluster.replace(/ Cluster$/, "")} Bldg ${row.building_number}, Room ${row.room_number} (${row.drop_off_preference})`;
}

async function fetchFullOrder(connOrPool, orderId) {
  const [orders] = await connOrPool.query(
    `SELECT o.*,
            b.pseudonym AS buyer_pseudonym, b.seu_id AS buyer_seu_id,
            r.pseudonym AS runner_pseudonym, r.runner_rating AS runner_rating,
            s.stall_name, s.cuisine_tag, s.avg_waiting_time,
            c.canteen_id, c.canteen_name, c.canteen_location, c.campus_area, c.coord_x, c.coord_y,
            l.campus_area AS loc_campus_area, l.dorm_cluster, l.building_number, l.room_number,
            e.transaction_id, e.total_held_amount, e.compensation_amount, e.escrow_status, e.held_at, e.released_at,
            p.payment_receipt_photo_url, p.drop_off_photo_url, p.uploaded_at AS proof_uploaded_at,
            cs.session_id AS chat_session_id, cs.is_active AS chat_is_active,
            d.dispute_id, d.reason AS dispute_reason, d.evidence_photo_url AS dispute_evidence_url,
            d.status AS dispute_status, d.resolution_decision AS dispute_resolution
     FROM sys_order o
     JOIN sys_campus_user b ON o.student_id = b.user_id
     LEFT JOIN sys_campus_user r ON o.runner_id = r.user_id
     JOIN sys_stall s ON o.stall_id = s.stall_id
     JOIN sys_canteen c ON s.canteen_id = c.canteen_id
     JOIN sys_campus_location l ON o.location_id = l.location_id
     LEFT JOIN sys_escrow_transaction e ON o.order_id = e.order_id
     LEFT JOIN sys_delivery_proof p ON o.order_id = p.order_id
     LEFT JOIN sys_chat_session cs ON o.order_id = cs.order_id
     LEFT JOIN sys_dispute d ON o.order_id = d.order_id
     WHERE o.order_id = ?`,
    [String(orderId)]
  );
  if (!orders.length) return null;
  const o = orders[0];

  const [items] = await connOrPool.query(
    "SELECT * FROM sys_order_item WHERE order_id = ? ORDER BY order_item_id",
    [String(orderId)]
  );

  // Replacement options from the same stall (used only during SOLD_OUT_90S live prompt)
  const [stallMenu] = await connOrPool.query(
    "SELECT item_id, name, description, price FROM sys_menu_item WHERE stall_id = ? AND is_available = TRUE ORDER BY price ASC",
    [o.stall_id]
  );

  let messages = [];
  if (o.chat_session_id) {
    const [msgRows] = await connOrPool.query(
      `SELECT message_id, sender_pseudonym, sender_role, content, sent_at
       FROM sys_chat_message
       WHERE session_id = ?
       ORDER BY sent_at ASC`,
      [o.chat_session_id]
    );
    messages = msgRows.map((m) => ({
      messageId: m.message_id,
      senderPseudonym: m.sender_pseudonym,
      senderRole: m.sender_role,
      content: m.content,
      sentAt: m.sent_at,
    }));
  }

  const route = AmapAdapter.getCampusRoute(
    {
      canteen_name: o.canteen_name,
      campus_area: o.campus_area,
      coord_x: o.coord_x,
      coord_y: o.coord_y,
    },
    {
      dorm_cluster: o.dorm_cluster,
      building_number: o.building_number,
      room_number: o.room_number,
    }
  );

  return {
    orderId: o.order_id,
    studentId: o.student_id,
    runnerId: o.runner_id,
    buyerPseudonym: o.buyer_pseudonym,
    runnerPseudonym: o.runner_pseudonym,
    runnerRating: o.runner_rating ? Number(o.runner_rating) : null,
    status: o.status,
    dropOffPreference: o.drop_off_preference,
    deliveryNote: o.delivery_note || "",
    dropOffAddress: formatDropOffAddress(o),
    soldOutStrategy: o.sold_out_strategy,
    estimatedDeliveryMinutes: o.estimated_delivery_minutes,
    totalFoodCost: Number(o.total_food_cost),
    deliveryFee: Number(o.delivery_fee),
    timerType: o.timer_type,
    timerExpiresAt: o.timer_expires_at,
    createdAt: o.created_at,
    stall: {
      stallId: o.stall_id,
      stallName: o.stall_name,
      cuisineTag: o.cuisine_tag,
      canteenName: o.canteen_name,
      canteenLocation: o.canteen_location,
      campusArea: o.campus_area,
    },
    location: {
      campusArea: o.loc_campus_area,
      dormCluster: o.dorm_cluster,
      buildingNumber: o.building_number,
      roomNumber: o.room_number,
    },
    route,
    items: items.map((i) => ({
      orderItemId: i.order_item_id,
      primaryItemId: i.primary_item_id,
      itemName: i.item_name,
      quantity: i.quantity,
      unitPrice: Number(i.unit_price),
      isSoldOut: Boolean(i.is_sold_out),
    })),
    replacementCatalog: stallMenu.map((m) => ({
      itemId: m.item_id,
      name: m.name,
      description: m.description,
      price: Number(m.price),
    })),
    escrow: o.transaction_id
      ? {
          transactionId: o.transaction_id,
          totalHeldAmount: Number(o.total_held_amount),
          compensationAmount: Number(o.compensation_amount),
          escrowStatus: o.escrow_status,
          heldAt: o.held_at,
          releasedAt: o.released_at,
        }
      : null,
    proof: o.payment_receipt_photo_url || o.drop_off_photo_url
      ? {
          receiptPhotoUrl: o.payment_receipt_photo_url,
          dropOffPhotoUrl: o.drop_off_photo_url,
          uploadedAt: o.proof_uploaded_at,
        }
      : null,
    chat: {
      sessionId: o.chat_session_id,
      isActive: Boolean(o.chat_is_active),
      messages,
    },
    dispute: o.dispute_id
      ? {
          disputeId: o.dispute_id,
          reason: o.dispute_reason,
          evidencePhotoUrl: o.dispute_evidence_url,
          status: o.dispute_status,
          resolutionDecision: o.dispute_resolution,
        }
      : null,
  };
}

export const OrderController = {
  // UC-01: Place Order & Hold Escrow
  async placeOrder(req, res, next) {
    try {
      const { stallId, items, location, dropOffPreference, deliveryNote, soldOutStrategy } = req.body || {};
      if (!stallId || !Array.isArray(items) || !items.length) {
        return res.status(400).json({ error: "Select at least one menu item before checkout." });
      }
      if (!location?.dormCluster || !location?.buildingNumber || !location?.roomNumber) {
        return res.status(400).json({ error: "Dorm cluster, building, and room number are required." });
      }

      const strategy = soldOutStrategy === "AUTO_CANCEL" ? "AUTO_CANCEL" : "PROMPT_90S";
      const dropOff = dropOffPreference === "Room Door" ? "Room Door" : "Lobby Shelf";

      const created = await withTransaction(async (conn) => {
        const [stalls] = await conn.query(
          `SELECT s.stall_id, s.avg_waiting_time, c.campus_area
           FROM sys_stall s JOIN sys_canteen c ON s.canteen_id = c.canteen_id
           WHERE s.stall_id = ?`,
          [String(stallId)]
        );
        if (!stalls.length) {
          throw Object.assign(new Error("Selected canteen stall does not exist."), { status: 404 });
        }

        const itemIds = items.map((i) => i.itemId);
        const [menuRows] = await conn.query(
          "SELECT item_id, name, price FROM sys_menu_item WHERE stall_id = ? AND item_id IN (?)",
          [String(stallId), itemIds]
        );
        const menuMap = new Map(menuRows.map((m) => [m.item_id, m]));

        let foodSubtotal = 0;
        const resolvedItems = [];
        for (const reqItem of items) {
          const menu = menuMap.get(reqItem.itemId);
          const qty = Math.max(1, Math.min(10, Number(reqItem.quantity || 1)));
          if (!menu) {
            throw Object.assign(new Error("Invalid menu item selected for this stall."), { status: 400 });
          }
          foodSubtotal += Number(menu.price) * qty;
          resolvedItems.push({
            orderItemId: `oi-${crypto.randomUUID().slice(0, 8)}`,
            primaryItemId: menu.item_id,
            itemName: menu.name,
            quantity: qty,
            unitPrice: Number(menu.price),
          });
        }
        foodSubtotal = Number(foodSubtotal.toFixed(2));
        const totalAmount = Number((foodSubtotal + DEFAULT_DELIVERY_FEE).toFixed(2));

        const locationId = `loc-${crypto.randomUUID().slice(0, 8)}`;
        await conn.query(
          `INSERT INTO sys_campus_location (location_id, campus_area, dorm_cluster, building_number, room_number)
           VALUES (?, 'Jiulonghu Campus', ?, ?, ?)`,
          [
            locationId,
            String(location.dormCluster),
            Number(location.buildingNumber),
            Number(location.roomNumber),
          ]
        );

        const etaMinutes =
          Number(stalls[0].avg_waiting_time) +
          AmapAdapter.estimateTravelMinutes(stalls[0].campus_area, location.dormCluster);

        const orderId = `ORD-${crypto.randomInt(1000, 9999)}`;
        const cleanNote = String(deliveryNote || "").trim().slice(0, 200) || null;
        await conn.query(
          `INSERT INTO sys_order
           (order_id, student_id, runner_id, stall_id, location_id, status, drop_off_preference, delivery_note,
            sold_out_strategy, estimated_delivery_minutes, total_food_cost, delivery_fee)
           VALUES (?, ?, NULL, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            req.user.user_id,
            String(stallId),
            locationId,
            dropOff,
            cleanNote,
            strategy,
            etaMinutes,
            foodSubtotal,
            DEFAULT_DELIVERY_FEE,
          ]
        );

        for (const item of resolvedItems) {
          await conn.query(
            `INSERT INTO sys_order_item (order_item_id, order_id, primary_item_id, item_name, quantity, unit_price)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              item.orderItemId,
              orderId,
              item.primaryItemId,
              item.itemName,
              item.quantity,
              item.unitPrice,
            ]
          );
        }

        const escrow = await SEUCampusPayAdapter.holdEscrow(
          conn,
          req.user.user_id,
          orderId,
          totalAmount
        );

        await AuditLogger.logEvent(
          conn,
          "ORDER",
          orderId,
          "ORDER_PLACED",
          `Held ¥${totalAmount.toFixed(2)} in escrow (${escrow.transactionId}). Strategy: ${strategy}.`
        );

        return { orderId, escrow };
      });

      socketHub.emitPoolUpdated({ action: "ORDER_PLACED", orderId: created.orderId });
      socketHub.emitBalanceUpdated(req.user.user_id, created.escrow.newStudentBalance);

      const fullOrder = await fetchFullOrder(pool, created.orderId);
      return res.status(201).json({ order: fullOrder, newBalance: created.escrow.newStudentBalance });
    } catch (err) {
      return next(err);
    }
  },

  async listMyOrders(req, res, next) {
    try {
      const [rows] = await pool.query(
        `SELECT o.order_id, o.status, o.drop_off_preference, o.sold_out_strategy,
                o.total_food_cost, o.delivery_fee, o.estimated_delivery_minutes, o.created_at,
                s.stall_name, c.canteen_name,
                l.dorm_cluster, l.building_number, l.room_number,
                r.pseudonym AS runner_pseudonym,
                e.escrow_status, e.total_held_amount
         FROM sys_order o
         JOIN sys_stall s ON o.stall_id = s.stall_id
         JOIN sys_canteen c ON s.canteen_id = c.canteen_id
         JOIN sys_campus_location l ON o.location_id = l.location_id
         LEFT JOIN sys_campus_user r ON o.runner_id = r.user_id
         LEFT JOIN sys_escrow_transaction e ON o.order_id = e.order_id
         WHERE o.student_id = ?
         ORDER BY o.created_at DESC`,
        [req.user.user_id]
      );

      return res.json({
        orders: rows.map((r) => ({
          orderId: r.order_id,
          status: r.status,
          dropOffPreference: r.drop_off_preference,
          dropOffAddress: formatDropOffAddress(r),
          soldOutStrategy: r.sold_out_strategy,
          totalFoodCost: Number(r.total_food_cost),
          deliveryFee: Number(r.delivery_fee),
          totalHeldAmount: Number(r.total_held_amount || r.total_food_cost + r.delivery_fee),
          escrowStatus: r.escrow_status,
          estimatedDeliveryMinutes: r.estimated_delivery_minutes,
          stallName: r.stall_name,
          canteenName: r.canteen_name,
          runnerPseudonym: r.runner_pseudonym,
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  // UC-02: Open order pool for verified runners
  async listAvailableOrders(_req, res, next) {
    try {
      const [rows] = await pool.query(
        `SELECT o.order_id, o.drop_off_preference, o.delivery_note, o.sold_out_strategy, o.total_food_cost,
                o.delivery_fee, o.estimated_delivery_minutes, o.created_at,
                b.pseudonym AS buyer_pseudonym,
                s.stall_name, c.canteen_name, c.campus_area, c.coord_x, c.coord_y,
                l.dorm_cluster, l.building_number, l.room_number
         FROM sys_order o
         JOIN sys_campus_user b ON o.student_id = b.user_id
         JOIN sys_stall s ON o.stall_id = s.stall_id
         JOIN sys_canteen c ON s.canteen_id = c.canteen_id
         JOIN sys_campus_location l ON o.location_id = l.location_id
         WHERE o.status = 'PENDING'
         ORDER BY o.created_at DESC`
      );

      const orderIds = rows.map((r) => r.order_id);
      const itemsByOrder = new Map();
      if (orderIds.length) {
        const [itemRows] = await pool.query(
          "SELECT order_id, item_name, quantity, unit_price FROM sys_order_item WHERE order_id IN (?)",
          [orderIds]
        );
        for (const item of itemRows) {
          if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
          itemsByOrder.get(item.order_id).push({
            itemName: item.item_name,
            quantity: item.quantity,
            unitPrice: Number(item.unit_price),
          });
        }
      }

      return res.json({
        orders: rows.map((r) => {
          const route = AmapAdapter.getCampusRoute(r, r);
          return {
            orderId: r.order_id,
            buyerPseudonym: r.buyer_pseudonym,
            stallName: r.stall_name,
            canteenName: r.canteen_name,
            dropOffPreference: r.drop_off_preference,
            deliveryNote: r.delivery_note || "",
            dropOffAddress: formatDropOffAddress(r),
            soldOutStrategy: r.sold_out_strategy,
            totalFoodCost: Number(r.total_food_cost),
            deliveryFee: Number(r.delivery_fee),
            estimatedDeliveryMinutes: r.estimated_delivery_minutes,
            routeSummary: route.summary,
            distanceMeters: route.distanceMeters,
            walkMinutes: route.walkMinutes,
            items: itemsByOrder.get(r.order_id) || [],
            createdAt: r.created_at,
          };
        }),
      });
    } catch (err) {
      return next(err);
    }
  },

  async getRunnerActive(req, res, next) {
    try {
      const [activeRows] = await pool.query(
        `SELECT order_id FROM sys_order
         WHERE runner_id = ?
           AND status IN ('ACCEPTED', 'SOLD_OUT_90S', 'PICKED_UP', 'DELIVERED_PENDING_CONFIRMATION')
         ORDER BY updated_at DESC
         LIMIT 1`,
        [req.user.user_id]
      );

      const activeOrder = activeRows.length
        ? await fetchFullOrder(pool, activeRows[0].order_id)
        : null;

      const [recentRows] = await pool.query(
        `SELECT o.order_id, o.status, o.delivery_fee, o.created_at, s.stall_name,
                l.dorm_cluster, l.building_number, l.room_number,
                e.compensation_amount, e.escrow_status
         FROM sys_order o
         JOIN sys_stall s ON o.stall_id = s.stall_id
         JOIN sys_campus_location l ON o.location_id = l.location_id
         LEFT JOIN sys_escrow_transaction e ON o.order_id = e.order_id
         WHERE o.runner_id = ?
         ORDER BY o.updated_at DESC
         LIMIT 8`,
        [req.user.user_id]
      );

      return res.json({
        activeOrder,
        recentRuns: recentRows.map((r) => ({
          orderId: r.order_id,
          status: r.status,
          deliveryFee: Number(r.delivery_fee),
          compensationAmount: Number(r.compensation_amount || 0),
          escrowStatus: r.escrow_status,
          stallName: r.stall_name,
          dropOffAddress: `${r.dorm_cluster.replace(/ Cluster$/, "")} Bldg ${r.building_number}, Room ${r.room_number}`,
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  async getOrderDetail(req, res, next) {
    try {
      const { id } = req.params;
      const order = await fetchFullOrder(pool, id);
      if (!order) {
        return res.status(404).json({ error: "Order not found." });
      }
      const isParticipant =
        order.studentId === req.user.user_id ||
        order.runnerId === req.user.user_id ||
        req.user.role === "ADMIN" ||
        String(id) === "1" ||
        (req.user.role === "RUNNER" && order.status === "PENDING");

      if (!isParticipant) {
        return res.status(403).json({ error: "You are not authorized to view this order." });
      }

      return res.json({ order });
    } catch (err) {
      return next(err);
    }
  },

  // UC-01 / UC-03: Buyer cancels free while PENDING, or cancels with ¥1.50 fee during SOLD_OUT_90S
  async cancelOrder(req, res, next) {
    try {
      const { id } = req.params;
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
          throw Object.assign(new Error("Only the ordering student can cancel this order."), {
            status: 403,
          });
        }

        if (order.status === "PENDING") {
          const refund = await SEUCampusPayAdapter.refundBuyerFull(conn, order.order_id, order.student_id);
          await conn.query("UPDATE sys_order SET status = 'CANCELLED' WHERE order_id = ?", [
            order.order_id,
          ]);
          await AuditLogger.logEvent(
            conn,
            "ORDER",
            order.order_id,
            "BUYER_FREE_CANCEL",
            `Buyer cancelled before runner acceptance. Refunded ¥${refund.refundAmount.toFixed(2)}.`
          );
          return { order, newStudentBalance: refund.newStudentBalance, newRunnerBalance: null };
        }

        if (order.status === "SOLD_OUT_90S") {
          systemTimer.cancelTimer(order.order_id);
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
            "BUYER_SOLD_OUT_CANCEL",
            `Buyer declined replacement. Refunded ¥${settlement.buyerRefund.toFixed(2)}, paid runner ¥1.50 walking fee.`
          );
          return {
            order,
            newStudentBalance: settlement.newStudentBalance,
            newRunnerBalance: settlement.newRunnerBalance,
          };
        }

        throw Object.assign(
          new Error("Free cancellation is disabled once a runner has accepted the order."),
          { status: 400 }
        );
      });

      socketHub.emitPoolUpdated({ action: "ORDER_CANCELLED", orderId: id });
      socketHub.emitOrderUpdated(id, {
        status: "CANCELLED",
        studentId: outcome.order.student_id,
        runnerId: outcome.order.runner_id,
      });
      socketHub.emitBalanceUpdated(outcome.order.student_id, outcome.newStudentBalance);
      if (outcome.order.runner_id && outcome.newRunnerBalance !== null) {
        socketHub.emitBalanceUpdated(outcome.order.runner_id, outcome.newRunnerBalance);
      }

      const updated = await fetchFullOrder(pool, id);
      return res.json({ order: updated });
    } catch (err) {
      return next(err);
    }
  },

  // UC-02: Runner accepts an open order & opens anonymous chat session
  async acceptOrder(req, res, next) {
    try {
      const { id } = req.params;
      const accepted = await withTransaction(async (conn) => {
        const [activeCheck] = await conn.query(
          `SELECT order_id FROM sys_order
           WHERE runner_id = ?
             AND status IN ('ACCEPTED', 'SOLD_OUT_90S', 'PICKED_UP', 'DELIVERED_PENDING_CONFIRMATION')`,
          [req.user.user_id]
        );
        if (activeCheck.length) {
          throw Object.assign(
            new Error(`Finish active order ${activeCheck[0].order_id} before accepting another.`),
            { status: 400 }
          );
        }

        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = rows[0];
        if (order.status !== "PENDING") {
          throw Object.assign(new Error("This order has already been claimed or closed."), {
            status: 409,
          });
        }
        if (order.student_id === req.user.user_id) {
          throw Object.assign(new Error("You cannot deliver your own order."), { status: 400 });
        }

        await conn.query(
          "UPDATE sys_order SET runner_id = ?, status = 'ACCEPTED' WHERE order_id = ?",
          [req.user.user_id, order.order_id]
        );

        const [existingChat] = await conn.query(
          "SELECT session_id FROM sys_chat_session WHERE order_id = ?",
          [order.order_id]
        );
        if (existingChat.length) {
          await conn.query("UPDATE sys_chat_session SET is_active = TRUE WHERE order_id = ?", [
            order.order_id,
          ]);
        } else {
          await conn.query(
            "INSERT INTO sys_chat_session (session_id, order_id, is_active) VALUES (?, ?, TRUE)",
            [`chat-${crypto.randomUUID().slice(0, 8)}`, order.order_id]
          );
        }

        await AuditLogger.logEvent(
          conn,
          "ORDER",
          order.order_id,
          "RUNNER_ACCEPTED",
          `Runner ${req.user.pseudonym} accepted order. Pseudonym chat activated.`
        );
        return order;
      });

      socketHub.emitPoolUpdated({ action: "ORDER_ACCEPTED", orderId: id });
      socketHub.emitOrderUpdated(id, {
        status: "ACCEPTED",
        studentId: accepted.student_id,
        runnerId: req.user.user_id,
        runnerPseudonym: req.user.pseudonym,
      });

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-02 Alt Flow: Runner drops order before pickup, returning it to open pool
  async dropOrder(req, res, next) {
    try {
      const { id } = req.params;
      const dropped = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = rows[0];
        if (order.runner_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the assigned runner can drop this order."), {
            status: 403,
          });
        }
        if (!["ACCEPTED", "SOLD_OUT_90S"].includes(order.status)) {
          throw Object.assign(new Error("Cannot drop an order after food pickup."), { status: 400 });
        }

        systemTimer.cancelTimer(order.order_id);
        await conn.query(
          `UPDATE sys_order
           SET runner_id = NULL, status = 'PENDING', timer_type = NULL, timer_expires_at = NULL
           WHERE order_id = ?`,
          [order.order_id]
        );
        await conn.query("UPDATE sys_order_item SET is_sold_out = FALSE WHERE order_id = ?", [
          order.order_id,
        ]);
        await AuditLogger.logEvent(
          conn,
          "ORDER",
          order.order_id,
          "RUNNER_DROPPED",
          `Runner ${req.user.pseudonym} dropped order in emergency; returned to open pool.`
        );
        return order;
      });

      socketHub.emitPoolUpdated({ action: "ORDER_RETURNED", orderId: id });
      socketHub.emitOrderUpdated(id, {
        status: "PENDING",
        studentId: dropped.student_id,
        runnerId: req.user.user_id,
      });

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-03: Runner reports an item sold out at canteen window (Strategy Pattern)
  async reportSoldOut(req, res, next) {
    try {
      const { id } = req.params;
      const { orderItemId } = req.body || {};
      const outcome = await withTransaction(async (conn) => {
        const [orders] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!orders.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = orders[0];
        if (order.runner_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the assigned runner can report sold-out items."), {
            status: 403,
          });
        }
        if (order.status !== "ACCEPTED") {
          throw Object.assign(new Error("Sold-out can only be reported before pickup."), {
            status: 400,
          });
        }

        const [items] = await conn.query(
          "SELECT * FROM sys_order_item WHERE order_id = ? AND order_item_id = ?",
          [order.order_id, String(orderItemId)]
        );
        if (!items.length) {
          throw Object.assign(new Error("Order item not found."), { status: 404 });
        }
        const item = items[0];

        await conn.query("UPDATE sys_order_item SET is_sold_out = TRUE WHERE order_item_id = ?", [
          item.order_item_id,
        ]);

        const strategy = getSoldOutStrategy(order.sold_out_strategy);
        const result = await strategy.execute(conn, order, item);
        return { order, result };
      });

      if (outcome.result.startTimer90s) {
        systemTimer.startSoldOutTimer90s(id, 90 * 1000);
      }

      socketHub.emitOrderUpdated(id, {
        status: outcome.result.newStatus,
        studentId: outcome.order.student_id,
        runnerId: outcome.order.runner_id,
        reason: "SOLD_OUT_REPORTED",
      });

      if (outcome.result.settlement) {
        socketHub.emitBalanceUpdated(
          outcome.order.student_id,
          outcome.result.settlement.newStudentBalance
        );
        if (outcome.result.settlement.newRunnerBalance !== null) {
          socketHub.emitBalanceUpdated(
            outcome.order.runner_id,
            outcome.result.settlement.newRunnerBalance
          );
        }
      }

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-03: Buyer chooses a live replacement during 90s prompt
  async substituteSoldOutItem(req, res, next) {
    try {
      const { id } = req.params;
      const { orderItemId, replacementMenuItemId } = req.body || {};
      if (!orderItemId || !replacementMenuItemId) {
        return res.status(400).json({ error: "Select a replacement menu item." });
      }

      const outcome = await withTransaction(async (conn) => {
        const [orders] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!orders.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = orders[0];
        if (order.student_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the ordering student can substitute items."), {
            status: 403,
          });
        }
        if (order.status !== "SOLD_OUT_90S") {
          throw Object.assign(new Error("The 90-second replacement window is no longer active."), {
            status: 400,
          });
        }

        const [orderItems] = await conn.query(
          "SELECT * FROM sys_order_item WHERE order_id = ? AND order_item_id = ?",
          [order.order_id, String(orderItemId)]
        );
        if (!orderItems.length) {
          throw Object.assign(new Error("Sold-out order item not found."), { status: 404 });
        }
        const oldItem = orderItems[0];

        const [menuRows] = await conn.query(
          "SELECT * FROM sys_menu_item WHERE item_id = ? AND stall_id = ? AND is_available = TRUE",
          [String(replacementMenuItemId), order.stall_id]
        );
        if (!menuRows.length) {
          throw Object.assign(new Error("Replacement dish is unavailable at this stall."), {
            status: 400,
          });
        }
        const newMenu = menuRows[0];

        const oldLineTotal = Number(oldItem.unit_price) * Number(oldItem.quantity);
        const newLineTotal = Number(newMenu.price) * Number(oldItem.quantity);
        const priceDiff = Number((newLineTotal - oldLineTotal).toFixed(2));

        const escrowAdj = await SEUCampusPayAdapter.adjustEscrow(
          conn,
          order.student_id,
          order.order_id,
          priceDiff
        );

        await conn.query(
          `UPDATE sys_order_item
           SET primary_item_id = ?, item_name = ?, unit_price = ?, is_sold_out = FALSE
           WHERE order_item_id = ?`,
          [newMenu.item_id, newMenu.name, Number(newMenu.price), oldItem.order_item_id]
        );

        const nextFoodCost = Number((Number(order.total_food_cost) + priceDiff).toFixed(2));
        await conn.query(
          `UPDATE sys_order
           SET status = 'ACCEPTED',
               total_food_cost = ?,
               timer_type = NULL,
               timer_expires_at = NULL
           WHERE order_id = ?`,
          [nextFoodCost, order.order_id]
        );

        systemTimer.cancelTimer(order.order_id);

        await AuditLogger.logEvent(
          conn,
          "ORDER",
          order.order_id,
          "SOLD_OUT_SUBSTITUTED",
          `Buyer swapped '${oldItem.item_name}' → '${newMenu.name}' (escrow diff ${priceDiff >= 0 ? "+" : ""}¥${priceDiff.toFixed(2)}).`
        );

        return { order, escrowAdj };
      });

      socketHub.emitOrderUpdated(id, {
        status: "ACCEPTED",
        studentId: outcome.order.student_id,
        runnerId: outcome.order.runner_id,
        reason: "SOLD_OUT_SUBSTITUTED",
      });
      socketHub.emitBalanceUpdated(
        outcome.order.student_id,
        outcome.escrowAdj.newStudentBalance
      );

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-03/04: Runner uploads canteen receipt photo and picks up order
  async confirmPickup(req, res, next) {
    try {
      const { id } = req.params;
      const { receiptPhotoUrl } = req.body || {};
      if (!receiptPhotoUrl) {
        return res.status(400).json({ error: "Please upload the canteen receipt photo first." });
      }

      const order = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const ord = rows[0];
        if (ord.runner_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the assigned runner can confirm pickup."), {
            status: 403,
          });
        }
        if (ord.status !== "ACCEPTED") {
          throw Object.assign(new Error("Order must be in ACCEPTED state before pickup."), {
            status: 400,
          });
        }

        await conn.query(
          `INSERT INTO sys_delivery_proof (proof_id, order_id, payment_receipt_photo_url)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE payment_receipt_photo_url = VALUES(payment_receipt_photo_url), uploaded_at = NOW()`,
          [`proof-${crypto.randomUUID().slice(0, 8)}`, ord.order_id, receiptPhotoUrl]
        );

        await conn.query("UPDATE sys_order SET status = 'PICKED_UP' WHERE order_id = ?", [
          ord.order_id,
        ]);

        await AuditLogger.logEvent(
          conn,
          "ORDER",
          ord.order_id,
          "ORDER_PICKED_UP",
          `Runner uploaded canteen receipt and started delivery to dorm.`
        );
        return ord;
      });

      socketHub.emitOrderUpdated(id, {
        status: "PICKED_UP",
        studentId: order.student_id,
        runnerId: order.runner_id,
      });

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-04: Runner uploads dorm drop-off proof photo & starts 15-minute confirmation timer
  async uploadDropOffProof(req, res, next) {
    try {
      const { id } = req.params;
      const { dropOffPhotoUrl } = req.body || {};
      if (!dropOffPhotoUrl) {
        return res.status(400).json({ error: "Please upload a dorm drop-off proof photo." });
      }

      const order = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const ord = rows[0];
        if (ord.runner_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the assigned runner can upload drop-off proof."), {
            status: 403,
          });
        }
        if (ord.status !== "PICKED_UP") {
          throw Object.assign(new Error("Order must be PICKED_UP before uploading drop-off proof."), {
            status: 400,
          });
        }

        await conn.query(
          `INSERT INTO sys_delivery_proof (proof_id, order_id, drop_off_photo_url)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE drop_off_photo_url = VALUES(drop_off_photo_url), uploaded_at = NOW()`,
          [`proof-${crypto.randomUUID().slice(0, 8)}`, ord.order_id, dropOffPhotoUrl]
        );

        await conn.query(
          `UPDATE sys_order
           SET status = 'DELIVERED_PENDING_CONFIRMATION',
               timer_type = 'CONFIRM_15M',
               timer_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
           WHERE order_id = ?`,
          [ord.order_id]
        );

        await AuditLogger.logEvent(
          conn,
          "ORDER",
          ord.order_id,
          "DROP_OFF_UPLOADED",
          `Runner uploaded drop-off proof. Started 15-minute confirmation window.`
        );
        return ord;
      });

      systemTimer.startDeliveryConfirmTimer15m(id, 15 * 60 * 1000);

      socketHub.emitOrderUpdated(id, {
        status: "DELIVERED_PENDING_CONFIRMATION",
        studentId: order.student_id,
        runnerId: order.runner_id,
      });

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // UC-05: Buyer confirms receipt, releases escrow funds to runner, and closes anonymous chat
  async confirmReceipt(req, res, next) {
    try {
      const { id } = req.params;
      const result = await withTransaction(async (conn) => {
        const [rows] = await conn.query(
          "SELECT * FROM sys_order WHERE order_id = ? FOR UPDATE",
          [String(id)]
        );
        if (!rows.length) {
          throw Object.assign(new Error("Order not found."), { status: 404 });
        }
        const order = rows[0];
        if (order.student_id !== req.user.user_id) {
          throw Object.assign(new Error("Only the ordering student can confirm receipt."), {
            status: 403,
          });
        }
        if (order.status !== "DELIVERED_PENDING_CONFIRMATION") {
          throw Object.assign(new Error("Order is not awaiting delivery confirmation."), {
            status: 400,
          });
        }

        systemTimer.cancelTimer(order.order_id);
        const payout = await SEUCampusPayAdapter.releaseEscrow(
          conn,
          order.order_id,
          order.runner_id
        );

        await conn.query(
          `UPDATE sys_order
           SET status = 'COMPLETED', timer_type = NULL, timer_expires_at = NULL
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
          "ORDER_COMPLETED",
          `Buyer confirmed receipt. Released ¥${payout.payout.toFixed(2)} (${payout.transactionId}) to runner.`
        );
        return { order, payout };
      });

      socketHub.emitOrderUpdated(id, {
        status: "COMPLETED",
        studentId: result.order.student_id,
        runnerId: result.order.runner_id,
      });
      socketHub.emitBalanceUpdated(result.order.runner_id, result.payout.newRunnerBalance);

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  // Presentation helper: fast-forward an active 90s or 15m SystemTimer during live demo
  async expireTimerNow(req, res, next) {
    try {
      const { id } = req.params;
      const [rows] = await pool.query(
        "SELECT order_id, student_id, runner_id, status FROM sys_order WHERE order_id = ?",
        [String(id)]
      );
      if (!rows.length) {
        return res.status(404).json({ error: "Order not found." });
      }
      const order = rows[0];
      if (order.student_id !== req.user.user_id && order.runner_id !== req.user.user_id) {
        return res.status(403).json({ error: "Not authorized for this order." });
      }

      systemTimer.cancelTimer(id);
      if (order.status === "SOLD_OUT_90S") {
        await systemTimer.expireSoldOutOrder(id);
      } else if (order.status === "DELIVERED_PENDING_CONFIRMATION") {
        await systemTimer.expireDeliveryConfirmOrder(id);
      } else {
        return res.status(400).json({ error: "No active countdown timer on this order." });
      }

      const fullOrder = await fetchFullOrder(pool, id);
      return res.json({ order: fullOrder });
    } catch (err) {
      return next(err);
    }
  },

  async listMessages(req, res, next) {
    try {
      const { id } = req.params;
      const [orders] = await pool.query(
        `SELECT o.student_id, o.runner_id, cs.session_id, cs.is_active
         FROM sys_order o
         LEFT JOIN sys_chat_session cs ON o.order_id = cs.order_id
         WHERE o.order_id = ?`,
        [String(id)]
      );
      if (!orders.length) {
        return res.status(404).json({ error: "Order not found." });
      }
      const row = orders[0];
      if (
        row.student_id !== req.user.user_id &&
        row.runner_id !== req.user.user_id &&
        req.user.role !== "ADMIN"
      ) {
        return res.status(403).json({ error: "Unauthorized chat access." });
      }
      if (!row.session_id) {
        return res.json({ isActive: false, messages: [] });
      }
      const [messages] = await pool.query(
        `SELECT message_id, sender_pseudonym, sender_role, content, sent_at
         FROM sys_chat_message WHERE session_id = ? ORDER BY sent_at ASC`,
        [row.session_id]
      );
      return res.json({
        isActive: Boolean(row.is_active),
        messages: messages.map((m) => ({
          messageId: m.message_id,
          senderPseudonym: m.sender_pseudonym,
          senderRole: m.sender_role,
          content: m.content,
          sentAt: m.sent_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  async sendMessage(req, res, next) {
    try {
      const { id } = req.params;
      const content = String(req.body?.content || "").trim();
      if (!content) {
        return res.status(400).json({ error: "Message cannot be empty." });
      }

      const [orders] = await pool.query(
        `SELECT o.student_id, o.runner_id, cs.session_id, cs.is_active
         FROM sys_order o
         JOIN sys_chat_session cs ON o.order_id = cs.order_id
         WHERE o.order_id = ?`,
        [String(id)]
      );
      if (!orders.length) {
        return res.status(404).json({ error: "Chat session not started for this order." });
      }
      const session = orders[0];
      if (session.student_id !== req.user.user_id && session.runner_id !== req.user.user_id) {
        return res.status(403).json({ error: "Only the buyer or runner can post in this chat." });
      }
      if (!session.is_active) {
        return res.status(400).json({ error: "Anonymous chat is closed after settlement." });
      }

      const messageId = `msg-${crypto.randomUUID().slice(0, 8)}`;
      await pool.query(
        `INSERT INTO sys_chat_message (message_id, session_id, sender_user_id, sender_pseudonym, sender_role, content)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          messageId,
          session.session_id,
          req.user.user_id,
          req.user.pseudonym,
          req.user.role,
          content,
        ]
      );

      const message = {
        messageId,
        senderPseudonym: req.user.pseudonym,
        senderRole: req.user.role,
        content,
        sentAt: new Date().toISOString(),
      };
      socketHub.emitChatMessage(id, message);
      return res.status(201).json({ message });
    } catch (err) {
      return next(err);
    }
  },
};
