<script setup>
import { computed } from "vue";
import { useRouter } from "vue-router";
import { StatusBadge } from "@/components/ui";
import { authState, dismissToast, logoutUser } from "@/stores/auth";

const router = useRouter();

const role = computed(() => authState.user?.role || "GUEST");
const showBuyerNav = computed(() => role.value === "GUEST" || role.value === "ORDERING_STUDENT");
const showRunnerNav = computed(() => role.value === "RUNNER");
const showAdminNav = computed(() => role.value === "ADMIN");

function handleSignOut() {
  logoutUser();
  router.push({ name: "HomePage" });
}
</script>

<template>
  <main class="app-shell">
    <nav class="app-nav" aria-label="Primary route navigation">
      <div class="app-nav-inner">
        <router-link :to="{ name: 'HomePage' }" class="app-brand">
          <span class="app-brand-mark" aria-hidden="true">SEU</span>
          <div class="app-brand-copy">
            <span class="app-brand-label">Jiulonghu Eats</span>
            <span class="app-brand-sub mono">Campus Delivery · Escrow</span>
          </div>
        </router-link>

        <div class="app-nav-links">
          <div class="nav-group" aria-label="Role navigation">
            <router-link id="home" class="nav-button" :to="{ name: 'HomePage' }">
              <button type="button">Home</button>
            </router-link>
            <router-link
              v-show="showBuyerNav"
              id="restaurants"
              class="nav-button"
              :to="{ name: 'RestaurantList' }"
            >
              <button type="button">Canteens</button>
            </router-link>
            <router-link
              v-show="showBuyerNav"
              id="restaurant-menu"
              class="nav-button"
              :to="{ name: 'RestaurantMenu', params: { id: 1 } }"
            >
              <button type="button">Menu</button>
            </router-link>
            <router-link
              v-show="showBuyerNav"
              id="orders"
              class="nav-button"
              :to="{ name: 'ClientOrderList' }"
            >
              <button type="button">Orders</button>
            </router-link>
            <router-link
              v-show="showBuyerNav"
              id="order-item"
              class="nav-button"
              :to="{ name: 'ClientOrderItem', params: { id: authState.latestOrderId || 1 } }"
            >
              <button type="button">Track</button>
            </router-link>

            <router-link
              v-show="showRunnerNav"
              id="delivery-available"
              class="nav-button"
              :to="{ name: 'DeliveryAvailableOrder' }"
            >
              <button type="button">Runner Pool</button>
            </router-link>
            <router-link
              v-show="showRunnerNav"
              id="delivery-current"
              class="nav-button"
              :to="{ name: 'DeliveryCurrentOrder' }"
            >
              <button type="button">Active Run</button>
            </router-link>

            <router-link
              v-show="showAdminNav"
              id="admin"
              class="nav-button"
              :to="{ name: 'AdminDashboard' }"
            >
              <button type="button">Admin</button>
            </router-link>

            <router-link id="balance" class="nav-button" :to="{ name: 'Balance' }">
              <button type="button">Wallet</button>
            </router-link>
          </div>
        </div>

        <div class="app-user-bar">
          <template v-if="authState.user">
            <router-link :to="{ name: 'Balance' }" class="user-pill">
              <span class="mono user-alias">{{ authState.user.pseudonym }}</span>
              <StatusBadge
                :status="
                  authState.user.role === 'RUNNER'
                    ? 'RUNNER'
                    : authState.user.role === 'ADMIN'
                      ? 'ADMIN'
                      : 'BUYER'
                "
                :tone="
                  authState.user.role === 'RUNNER'
                    ? 'brand'
                    : authState.user.role === 'ADMIN'
                      ? 'warning'
                      : 'escrow'
                "
              />
              <span v-if="authState.user.role !== 'ADMIN'" class="mono user-bal">
                ¥{{ Number(authState.user.balance || 0).toFixed(2) }}
              </span>
            </router-link>
            <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" @click="handleSignOut">
              Switch
            </button>
          </template>
          <router-link v-else :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary seu-btn-sm">
            Sign In
          </router-link>
        </div>
      </div>
    </nav>

    <div class="app-view">
      <router-view v-slot="{ Component }">
        <component :is="Component" />
      </router-view>
    </div>

    <!-- Real-Time Socket.IO Notification Toasts -->
    <div v-if="authState.toasts.length" class="toast-stack" aria-live="polite">
      <div
        v-for="toast in authState.toasts"
        :key="toast.id"
        class="toast-card"
        :class="`is-${toast.tone}`"
      >
        <div class="seu-between">
          <strong>{{ toast.title }}</strong>
          <button
            type="button"
            class="toast-close"
            aria-label="Dismiss notification"
            @click="dismissToast(toast.id)"
          >
            ×
          </button>
        </div>
        <p class="seu-muted" style="margin: 0.25rem 0 0; font-size: 0.86rem">{{ toast.message }}</p>
      </div>
    </div>
  </main>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-nav {
  background: var(--bg-glass);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 30;
}

.app-nav-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 0.8rem var(--space-6);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.app-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.72rem;
  text-decoration: none;
}

.app-brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.36rem 0.68rem;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  border-radius: var(--radius-sm);
  background: var(--brand-primary);
  color: var(--brand-primary-fg);
  border-bottom: 3px solid var(--brand-accent);
  box-shadow: var(--shadow-sm);
}

.app-brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.app-brand-label {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.06rem;
  color: var(--text-primary);
  letter-spacing: var(--heading-tracking);
}

.app-brand-sub {
  font-size: 0.66rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.app-nav-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.nav-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 3px;
  gap: 3px;
}

.nav-button {
  text-decoration: none;
}

.nav-button button {
  cursor: pointer;
  appearance: none;
  min-height: 32px;
  background: transparent;
  color: var(--text-secondary);
  border: none;
  border-radius: calc(var(--radius-sm) - 3px);
  padding: 0.42rem 0.85rem;
  font-size: 0.83rem;
  font-weight: 600;
  line-height: 1.2;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.nav-button button:hover {
  color: var(--text-primary);
  background: var(--bg-subtle);
}

.nav-button.router-link-exact-active button,
.nav-button.router-link-active button {
  background: var(--bg-surface);
  color: var(--brand-primary);
  box-shadow: var(--shadow-sm);
}

.app-user-bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.user-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.75rem;
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  text-decoration: none;
  transition: border-color 0.15s ease;
}

.user-pill:hover {
  border-color: var(--brand-primary);
}

.user-alias {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-primary);
}

.user-bal {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--brand-primary);
}

.app-view {
  flex: 1;
}

.toast-stack {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  width: min(360px, calc(100vw - 2.5rem));
}

.toast-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-left: 4px solid var(--brand-primary);
  border-radius: var(--radius-md);
  padding: 0.9rem 1.05rem;
  box-shadow: var(--shadow-elevated);
}

.toast-card.is-warning {
  border-left-color: var(--brand-accent);
  background: var(--warning-bg);
}

.toast-card.is-danger {
  border-left-color: var(--danger-fg);
  background: var(--danger-bg);
}

.toast-card.is-success {
  border-left-color: var(--success-fg);
  background: var(--success-bg);
}

.toast-close {
  cursor: pointer;
  border: none;
  background: transparent;
  font-size: 1.2rem;
  line-height: 1;
  color: var(--text-secondary);
}

@media (max-width: 960px) {
  .app-nav-inner {
    padding: 0.85rem var(--space-4);
  }
}
</style>
