import crypto from "node:crypto";

/**
 * SEUCampusPayAdapter (UML Adapter Pattern — implements ISEUPaymentGateway)
 * Encapsulates atomic Campus Card balance checks, escrow holds, adjustments,
 * releases, refunds, walking compensations, and dispute splits inside MySQL transactions.
 */
export const SEUCampusPayAdapter = {
  async holdEscrow(conn, studentId, orderId, totalAmount) {
    const amount = Number(Number(totalAmount).toFixed(2));
    const [users] = await conn.query(
      "SELECT user_id, balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
      [studentId]
    );
    if (!users.length) {
      throw Object.assign(new Error("Ordering student account not found."), { status: 404 });
    }
    const currentBalance = Number(users[0].balance);
    if (currentBalance < amount) {
      throw Object.assign(
        new Error(
          `Insufficient SEU Campus Card balance (¥${currentBalance.toFixed(2)} available, ¥${amount.toFixed(2)} required).`
        ),
        { status: 400 }
      );
    }

    const nextBalance = Number((currentBalance - amount).toFixed(2));
    await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
      nextBalance,
      studentId,
    ]);

    const txId = `TX-${crypto.randomInt(1000, 9999)}${crypto.randomBytes(1).toString("hex").toUpperCase()}`;
    await conn.query(
      `INSERT INTO sys_escrow_transaction (transaction_id, order_id, total_held_amount, compensation_amount, escrow_status)
       VALUES (?, ?, ?, 0.00, 'HELD')`,
      [txId, String(orderId), amount]
    );

    return { transactionId: txId, newStudentBalance: nextBalance, heldAmount: amount };
  },

  async adjustEscrow(conn, studentId, orderId, priceDiff) {
    const diff = Number(Number(priceDiff).toFixed(2));
    const [escrows] = await conn.query(
      "SELECT transaction_id, total_held_amount, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "HELD") {
      throw Object.assign(new Error("Escrow transaction is not in HELD state."), { status: 400 });
    }

    const [users] = await conn.query(
      "SELECT user_id, balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
      [studentId]
    );
    const currentBalance = Number(users[0].balance);
    if (diff > 0 && currentBalance < diff) {
      throw Object.assign(
        new Error(`Insufficient balance for replacement difference (+¥${diff.toFixed(2)}).`),
        { status: 400 }
      );
    }

    const nextBalance = Number((currentBalance - diff).toFixed(2));
    const nextHeld = Number((Number(escrows[0].total_held_amount) + diff).toFixed(2));

    await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
      nextBalance,
      studentId,
    ]);
    await conn.query(
      "UPDATE sys_escrow_transaction SET total_held_amount = ? WHERE transaction_id = ?",
      [nextHeld, escrows[0].transaction_id]
    );

    return { newStudentBalance: nextBalance, totalHeldAmount: nextHeld };
  },

  async releaseEscrow(conn, orderId, runnerId) {
    const [escrows] = await conn.query(
      "SELECT transaction_id, total_held_amount, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "HELD") {
      throw Object.assign(new Error("Escrow is not available to release."), { status: 400 });
    }
    const payout = Number(escrows[0].total_held_amount);

    const [runners] = await conn.query(
      "SELECT user_id, balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
      [runnerId]
    );
    const nextRunnerBalance = Number((Number(runners[0].balance) + payout).toFixed(2));

    await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
      nextRunnerBalance,
      runnerId,
    ]);
    await conn.query(
      "UPDATE sys_escrow_transaction SET escrow_status = 'RELEASED', released_at = NOW() WHERE transaction_id = ?",
      [escrows[0].transaction_id]
    );

    return { payout, newRunnerBalance: nextRunnerBalance, transactionId: escrows[0].transaction_id };
  },

  async refundBuyerFull(conn, orderId, studentId) {
    const [escrows] = await conn.query(
      "SELECT transaction_id, total_held_amount, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "HELD") {
      throw Object.assign(new Error("Escrow cannot be refunded."), { status: 400 });
    }
    const refundAmount = Number(escrows[0].total_held_amount);
    const [users] = await conn.query(
      "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
      [studentId]
    );
    const nextBalance = Number((Number(users[0].balance) + refundAmount).toFixed(2));

    await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
      nextBalance,
      studentId,
    ]);
    await conn.query(
      "UPDATE sys_escrow_transaction SET escrow_status = 'REFUNDED', released_at = NOW() WHERE transaction_id = ?",
      [escrows[0].transaction_id]
    );

    return { refundAmount, newStudentBalance: nextBalance };
  },

  async refundAndCompensate(conn, orderId, studentId, runnerId, walkingFee = 1.5) {
    const [escrows] = await conn.query(
      "SELECT transaction_id, total_held_amount, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "HELD") {
      throw Object.assign(new Error("Escrow is not held for compensation."), { status: 400 });
    }

    const totalHeld = Number(escrows[0].total_held_amount);
    const actualWalkingFee = Math.min(Number(walkingFee), totalHeld);
    const buyerRefund = Number((totalHeld - actualWalkingFee).toFixed(2));

    const [buyers] = await conn.query(
      "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
      [studentId]
    );
    const nextBuyerBalance = Number((Number(buyers[0].balance) + buyerRefund).toFixed(2));
    await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
      nextBuyerBalance,
      studentId,
    ]);

    let nextRunnerBalance = null;
    if (runnerId) {
      const [runners] = await conn.query(
        "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
        [runnerId]
      );
      nextRunnerBalance = Number((Number(runners[0].balance) + actualWalkingFee).toFixed(2));
      await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
        nextRunnerBalance,
        runnerId,
      ]);
    }

    await conn.query(
      `UPDATE sys_escrow_transaction
       SET escrow_status = 'REFUNDED', compensation_amount = ?, released_at = NOW()
       WHERE transaction_id = ?`,
      [actualWalkingFee, escrows[0].transaction_id]
    );

    return {
      buyerRefund,
      walkingFee: actualWalkingFee,
      newStudentBalance: nextBuyerBalance,
      newRunnerBalance: nextRunnerBalance,
    };
  },

  async freezeEscrow(conn, orderId) {
    const [escrows] = await conn.query(
      "SELECT transaction_id, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "HELD") {
      throw Object.assign(new Error("Escrow can only be frozen while HELD."), { status: 400 });
    }
    await conn.query(
      "UPDATE sys_escrow_transaction SET escrow_status = 'FROZEN' WHERE transaction_id = ?",
      [escrows[0].transaction_id]
    );
    return escrows[0].transaction_id;
  },

  async settleDispute(conn, orderId, studentId, runnerId, decision) {
    const [escrows] = await conn.query(
      "SELECT transaction_id, total_held_amount, escrow_status FROM sys_escrow_transaction WHERE order_id = ? FOR UPDATE",
      [String(orderId)]
    );
    if (!escrows.length || escrows[0].escrow_status !== "FROZEN") {
      throw Object.assign(new Error("Escrow must be FROZEN to arbitrate."), { status: 400 });
    }
    const total = Number(escrows[0].total_held_amount);

    let buyerShare = 0;
    let runnerShare = 0;
    let finalEscrowStatus = "RELEASED";

    if (decision === "REFUND_BUYER") {
      buyerShare = total;
      finalEscrowStatus = "REFUNDED";
    } else if (decision === "PAY_RUNNER") {
      runnerShare = total;
      finalEscrowStatus = "RELEASED";
    } else if (decision === "SPLIT_FUNDS") {
      buyerShare = Number((total / 2).toFixed(2));
      runnerShare = Number((total - buyerShare).toFixed(2));
      finalEscrowStatus = "RELEASED";
    } else {
      throw Object.assign(new Error("Invalid dispute resolution decision."), { status: 400 });
    }

    let newStudentBalance = null;
    if (buyerShare > 0) {
      const [buyers] = await conn.query(
        "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
        [studentId]
      );
      newStudentBalance = Number((Number(buyers[0].balance) + buyerShare).toFixed(2));
      await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
        newStudentBalance,
        studentId,
      ]);
    }

    let newRunnerBalance = null;
    if (runnerShare > 0 && runnerId) {
      const [runners] = await conn.query(
        "SELECT balance FROM sys_campus_user WHERE user_id = ? FOR UPDATE",
        [runnerId]
      );
      newRunnerBalance = Number((Number(runners[0].balance) + runnerShare).toFixed(2));
      await conn.query("UPDATE sys_campus_user SET balance = ? WHERE user_id = ?", [
        newRunnerBalance,
        runnerId,
      ]);
    }

    await conn.query(
      "UPDATE sys_escrow_transaction SET escrow_status = ?, released_at = NOW() WHERE transaction_id = ?",
      [finalEscrowStatus, escrows[0].transaction_id]
    );

    return { buyerShare, runnerShare, finalEscrowStatus, newStudentBalance, newRunnerBalance };
  },
};
