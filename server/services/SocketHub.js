/**
 * SocketHub — Central Socket.IO event broadcaster for real-time two-laptop sync.
 * Manages rooms: 'pool', 'admin', 'user:<userId>', and 'order:<orderId>'.
 */
class SocketHub {
  constructor() {
    this.io = null;
  }

  init(io) {
    this.io = io;
    io.on("connection", (socket) => {
      socket.on("join:user", ({ userId, role } = {}) => {
        if (userId) socket.join(`user:${userId}`);
        if (role === "RUNNER") socket.join("pool");
        if (role === "ADMIN") socket.join("admin");
      });

      socket.on("join:order", (orderId) => {
        if (orderId) socket.join(`order:${orderId}`);
      });

      socket.on("leave:order", (orderId) => {
        if (orderId) socket.leave(`order:${orderId}`);
      });

      socket.on("join:pool", () => {
        socket.join("pool");
      });
    });
  }

  emitPoolUpdated(payload = {}) {
    if (!this.io) return;
    this.io.to("pool").emit("pool:updated", payload);
  }

  emitOrderUpdated(orderId, payload = {}) {
    if (!this.io) return;
    const event = { orderId: String(orderId), ...payload };
    this.io.to(`order:${orderId}`).emit("order:updated", event);
    if (payload.studentId) {
      this.io.to(`user:${payload.studentId}`).emit("order:updated", event);
    }
    if (payload.runnerId) {
      this.io.to(`user:${payload.runnerId}`).emit("order:updated", event);
    }
  }

  emitChatMessage(orderId, message) {
    if (!this.io) return;
    this.io.to(`order:${orderId}`).emit("chat:message", { orderId: String(orderId), message });
  }

  emitBalanceUpdated(userId, balance) {
    if (!this.io || !userId) return;
    this.io.to(`user:${userId}`).emit("balance:updated", { userId, balance: Number(balance) });
  }

  emitDisputeUpdated(payload = {}) {
    if (!this.io) return;
    this.io.to("admin").emit("dispute:updated", payload);
  }
}

export const socketHub = new SocketHub();
