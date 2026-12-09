<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState } from "@/stores/auth";

const orders = ref([]);
const filter = ref("ALL");
const loading = ref(true);
const errorMsg = ref("");

const filteredOrders = computed(() => {
  if (filter.value === "ALL") return orders.value;
  if (filter.value === "ACTIVE") {
    return orders.value.filter((o) =>
      ["PENDING", "ACCEPTED", "SOLD_OUT_90S", "PICKED_UP", "DELIVERED_PENDING_CONFIRMATION", "DISPUTED"].includes(
        o.status
      )
    );
  }
  return orders.value.filter((o) => o.status === filter.value);
});

async function fetchOrders() {
  if (!authState.user) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest("/orders/mine");
    orders.value = data.orders || [];
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

let offOrderUpdated = null;
onMounted(() => {
  fetchOrders();
  offOrderUpdated = onSocketEvent("order:updated", fetchOrders);
});

onUnmounted(() => {
  if (offOrderUpdated) offOrderUpdated();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        eyebrow="MODULE 1 · ORDER TRACKING"
        title="Your Campus Food Orders"
        subtitle="Track live order progress from open runner pool through canteen pickup, drop-off proof, and Campus Card escrow settlement."
      >
        <template #actions>
          <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-primary">
            + Place New Order
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Sign in as an Ordering Student on the Home page to view your orders.</p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Go to Sign In →
          </router-link>
        </template>
      </BaseCard>

      <template v-else>
        <div class="seu-between">
          <div class="seu-segmented">
            <button type="button" :class="{ active: filter === 'ALL' }" @click="filter = 'ALL'">All</button>
            <button type="button" :class="{ active: filter === 'ACTIVE' }" @click="filter = 'ACTIVE'">Active</button>
            <button type="button" :class="{ active: filter === 'COMPLETED' }" @click="filter = 'COMPLETED'">
              Completed
            </button>
            <button type="button" :class="{ active: filter === 'CANCELLED' }" @click="filter = 'CANCELLED'">
              Cancelled
            </button>
          </div>

          <button type="button" class="seu-btn seu-btn-secondary seu-btn-sm" @click="fetchOrders">
            Refresh
          </button>
        </div>

        <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>
        <p v-else-if="loading" class="seu-muted">Loading your orders...</p>
        <BaseCard v-else-if="!filteredOrders.length">
          <p class="seu-muted">No orders match this filter yet. Browse Jiulonghu canteens to place one.</p>
          <template #footer>
            <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-primary">
              Browse Canteens →
            </router-link>
          </template>
        </BaseCard>

        <div v-else class="seu-grid-2">
          <BaseCard v-for="order in filteredOrders" :key="order.orderId">
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">ORDER #{{ order.orderId }}</span>
                  <h2 class="order-title">{{ order.stallName }}</h2>
                  <p class="seu-muted" style="margin: 0.15rem 0 0">{{ order.canteenName }}</p>
                </div>
                <StatusBadge :status="order.status" />
              </div>
            </template>

            <div class="seu-subpanel seu-stack-sm">
              <div class="seu-between">
                <span class="seu-muted">Destination</span>
                <strong class="mono" style="font-size: 0.85rem">{{ order.dropOffAddress }}</strong>
              </div>
              <div class="seu-between">
                <span class="seu-muted">Assigned Runner</span>
                <strong class="mono" style="font-size: 0.85rem">
                  {{ order.runnerPseudonym || "Waiting in Open Pool" }}
                </strong>
              </div>
              <div class="seu-between">
                <span class="seu-muted">Total Escrow</span>
                <strong class="mono" style="color: var(--brand-primary)">
                  ¥{{ order.totalHeldAmount.toFixed(2) }}
                </strong>
              </div>
            </div>

            <template #footer>
              <div class="seu-between">
                <StatusBadge :status="order.escrowStatus || 'HELD'" />
                <router-link
                  :to="{ name: 'ClientOrderItem', params: { id: order.orderId } }"
                  class="seu-btn seu-btn-primary"
                >
                  Track Live Order →
                </router-link>
              </div>
            </template>
          </BaseCard>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.order-title {
  font-size: 1.22rem;
  margin: 0;
}
</style>
