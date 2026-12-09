import { io } from "socket.io-client";

let socket = null;
let currentUser = null;
const joinedOrders = new Set();

export function getSocket() {
  if (!socket) {
    socket = io({
      transports: ["websocket", "polling"],
      autoConnect: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    });

    socket.on("connect", () => {
      if (currentUser) {
        socket.emit("join:user", {
          userId: currentUser.userId,
          role: currentUser.role,
        });
      }
      for (const orderId of joinedOrders) {
        socket.emit("join:order", String(orderId));
      }
    });
  }
  return socket;
}

export function identifySocketUser(user) {
  currentUser = user || null;
  const s = getSocket();
  if (user && s.connected) {
    s.emit("join:user", { userId: user.userId, role: user.role });
  }
}

export function joinOrderRoom(orderId) {
  if (!orderId) return;
  const key = String(orderId);
  joinedOrders.add(key);
  const s = getSocket();
  if (s.connected) {
    s.emit("join:order", key);
  }
}

export function leaveOrderRoom(orderId) {
  if (!orderId) return;
  const key = String(orderId);
  joinedOrders.delete(key);
  if (socket && socket.connected) {
    socket.emit("leave:order", key);
  }
}

export function onSocketEvent(event, handler) {
  const s = getSocket();
  s.on(event, handler);
  return () => s.off(event, handler);
}
