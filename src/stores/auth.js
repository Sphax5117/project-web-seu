import { computed, reactive } from "vue";
import { apiRequest, getStoredToken, setStoredToken } from "@/services/api";
import { identifySocketUser, onSocketEvent } from "@/services/socket";

const USER_KEY = "seu_delivery_user";

function readCachedUser() {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export const authState = reactive({
  user: readCachedUser(),
  loading: false,
  initialized: false,
  latestOrderId: "1",
  toasts: [],
});

export function setLatestOrderId(orderId) {
  if (orderId) authState.latestOrderId = String(orderId);
}

export const isAuthenticated = computed(() => Boolean(authState.user));
export const isBuyer = computed(() => authState.user?.role === "ORDERING_STUDENT");
export const isRunner = computed(() => authState.user?.role === "RUNNER");
export const isAdmin = computed(() => authState.user?.role === "ADMIN");

export function pushToast(title, message, tone = "escrow") {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  authState.toasts.push({ id, title, message, tone });
  setTimeout(() => {
    dismissToast(id);
  }, 5500);
}

export function dismissToast(id) {
  const idx = authState.toasts.findIndex((t) => t.id === id);
  if (idx !== -1) authState.toasts.splice(idx, 1);
}

let socketListenersBound = false;
function bindGlobalSocketListeners() {
  if (socketListenersBound) return;
  socketListenersBound = true;

  onSocketEvent("balance:updated", ({ userId, balance }) => {
    if (authState.user && authState.user.userId === userId) {
      authState.user.balance = Number(balance);
      writeCachedUser(authState.user);
    }
  });

  onSocketEvent("pool:updated", ({ action, orderId }) => {
    if (authState.user?.role === "RUNNER" && action === "ORDER_PLACED") {
      pushToast("New Open Order", `Order ${orderId} posted to Jiulonghu pool.`, "brand");
    }
  });

  onSocketEvent("order:updated", ({ orderId, status, reason }) => {
    if (!authState.user) return;
    if (status === "SOLD_OUT_90S") {
      pushToast("90s Sold-Out Alert", `Order ${orderId} needs a dish replacement.`, "warning");
    } else if (reason === "SOLD_OUT_90S_TIMEOUT") {
      pushToast("90s Timer Expired", `Order ${orderId} auto-cancelled with compensation.`, "danger");
    } else if (status === "DELIVERED_PENDING_CONFIRMATION") {
      pushToast("Food Delivered", `Order ${orderId} arrived! Please confirm within 15m.`, "escrow");
    } else if (status === "COMPLETED") {
      pushToast("Escrow Settled", `Order ${orderId} completed and escrow released.`, "success");
    }
  });
}

export async function initAuth() {
  bindGlobalSocketListeners();
  const token = getStoredToken();
  if (!token) {
    authState.user = null;
    writeCachedUser(null);
    authState.initialized = true;
    return;
  }
  try {
    const data = await apiRequest("/auth/me");
    authState.user = data.user;
    writeCachedUser(data.user);
    identifySocketUser(data.user);
  } catch {
    setStoredToken("");
    authState.user = null;
    writeCachedUser(null);
  } finally {
    authState.initialized = true;
  }
}

export async function loginUser(seuId, password) {
  authState.loading = true;
  try {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ seuId, password }),
    });
    setStoredToken(data.token);
    authState.user = data.user;
    writeCachedUser(data.user);
    identifySocketUser(data.user);
    pushToast("Signed In", `Welcome ${data.user.pseudonym} (${data.user.role}).`, "escrow");
    return data.user;
  } finally {
    authState.loading = false;
  }
}

export async function registerUser(payload) {
  authState.loading = true;
  try {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    authState.user = data.user;
    writeCachedUser(data.user);
    identifySocketUser(data.user);
    return data.user;
  } finally {
    authState.loading = false;
  }
}

export async function refreshUser() {
  if (!getStoredToken()) return null;
  const data = await apiRequest("/auth/me");
  authState.user = data.user;
  writeCachedUser(data.user);
  identifySocketUser(data.user);
  return data.user;
}

export function logoutUser() {
  setStoredToken("");
  authState.user = null;
  writeCachedUser(null);
  identifySocketUser(null);
}
