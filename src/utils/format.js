export function cleanStallName(name) {
  return String(name || "").replace(/^Stall\s*#\d+\s*[·\-–]\s*/i, "");
}

export function cleanLocation(loc) {
  return String(loc || "").replace(/\s*·\s*/g, ", ");
}

export function cleanAddress(addr) {
  return String(addr || "")
    .replace(/\s*Cluster\s*/g, " ")
    .replace(/\s*·\s*/g, " ")
    .replace(/\bRm\s+/g, "Room ")
    .replace(/(Bldg\s+\d+)\s+(Room\s+\d+)/, "$1, $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function formatSoldOutRule(strategy) {
  return strategy === "AUTO_CANCEL" ? "Auto-cancel" : "90s prompt";
}

const ACTION_LABELS = {
  ORDER_PLACED: "Order placed",
  ORDER_ACCEPTED: "Order accepted",
  ORDER_DROPPED: "Order dropped",
  ORDER_PICKED_UP: "Order picked up",
  ORDER_DELIVERED: "Order delivered",
  ORDER_COMPLETED: "Order completed",
  ORDER_CANCELLED: "Order cancelled",
  CARD_TOP_UP: "Card top-up",
  USER_REGISTERED: "Account registered",
  ADMIN_VERIFY_USER: "Account verified",
  SOLD_OUT_PROMPT_90S: "Item sold out",
  SOLD_OUT_AUTO_CANCEL: "Auto-cancelled",
  ITEM_SUBSTITUTED: "Item swapped",
  TIMER_90S_EXPIRED: "90s timer expired",
  TIMER_15M_AUTO_RELEASED: "Auto-confirmed",
  DISPUTE_OPENED: "Dispute opened",
  DISPUTE_RESOLVED: "Dispute resolved",
};

export function formatActionLabel(action) {
  const key = String(action || "").trim().toUpperCase();
  if (ACTION_LABELS[key]) return ACTION_LABELS[key];
  if (!key) return "";
  const words = key.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
