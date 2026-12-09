<script setup></script>

<template>
  <main class="app-shell">
    <nav class="app-nav" aria-label="Primary route navigation">
      <div class="app-nav-inner">
        <div class="app-brand">
          <span class="app-brand-mark" aria-hidden="true">SEU</span>
          <div class="app-brand-copy">
            <span class="app-brand-label">Jiulonghu Delivery</span>
            <span class="app-brand-sub mono">Campus Peer-to-Peer</span>
          </div>
        </div>
        <div class="app-nav-links">
          <router-link id="home" class="nav-button" :to="{ name: 'HomePage' }">
            <button type="button">HomePage</button>
          </router-link>
          <router-link id="restaurants" class="nav-button" :to="{ name: 'RestaurantList' }">
            <button type="button">RestaurantList</button>
          </router-link>
          <router-link id="restaurant-menu" class="nav-button" :to="{ name: 'RestaurantMenu', params: { id: 1 } }">
            <button type="button">Restaurant Menu #1</button>
          </router-link>
          <router-link id="orders" class="nav-button" :to="{ name: 'ClientOrderList' }">
            <button type="button">ClientOrders</button>
          </router-link>
          <router-link id="order-item" class="nav-button" :to="{ name: 'ClientOrderItem', params: { id: 1 } }">
            <button type="button">ClientOrder #1</button>
          </router-link>
          <router-link id="delivery-available" class="nav-button" :to="{ name: 'DeliveryAvailableOrder' }">
            <button type="button">DeliveryAvailable</button>
          </router-link>
          <router-link id="delivery-current" class="nav-button" :to="{ name: 'DeliveryCurrentOrder' }">
            <button type="button">DeliveryCurrent</button>
          </router-link>
          <router-link id="balance" class="nav-button" :to="{ name: 'Balance' }">
            <button type="button">Balance</button>
          </router-link>
        </div>
      </div>
    </nav>
    <div class="app-view">
      <router-view v-slot="{ Component }">
        <component :is="Component" />
      </router-view>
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
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 30;
}

.app-nav-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 0.95rem var(--space-7);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.app-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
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
  font-size: 1.05rem;
  color: var(--text-primary);
  letter-spacing: var(--heading-tracking);
}

.app-brand-sub {
  font-size: 0.68rem;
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

.nav-button {
  text-decoration: none;
}

.nav-button button {
  cursor: pointer;
  appearance: none;
  min-height: 38px;
  background: var(--bg-surface);
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.5rem 0.95rem;
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.2;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.nav-button button:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
  background: var(--bg-elevated);
}

.nav-button.router-link-exact-active button {
  background: var(--brand-primary);
  color: var(--brand-primary-fg);
  border-color: var(--brand-primary);
  box-shadow: var(--shadow-btn);
}

.app-view {
  flex: 1;
}

@media (max-width: 960px) {
  .app-nav-inner {
    padding: 0.85rem var(--space-4);
  }
}
</style>
