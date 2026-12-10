<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState } from "@/stores/auth";
import { cleanAddress, cleanStallName } from "@/utils/format";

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
      <PageHeader title="Orders">
        <template #actions>
          <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-primary">
            New order
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Sign in on the Home page to view your orders.</p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Sign in
          </router-link>
        </template>
      </BaseCard>

      <template v-else>
        <div class="seu-segmented" style="align-self: flex-start">
          <button type="button" :class="{ active: filter === 'ALL' }" @click="filter = 'ALL'">All</button>
          <button type="button" :class="{ active: filter === 'ACTIVE' }" @click="filter = 'ACTIVE'">Active</button>
          <button type="button" :class="{ active: filter === 'COMPLETED' }" @click="filter = 'COMPLETED'">
            Completed
          </button>
          <button type="button" :class="{ active: filter === 'CANCELLED' }" @click="filter = 'CANCELLED'">
            Cancelled
          </button>
        </div>

        <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>
        <p v-else-if="loading" class="seu-muted">Loading orders...</p>
        <BaseCard v-else-if="!filteredOrders.length">
          <p class="seu-muted">No orders match this filter.</p>
          <template #footer>
            <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-primary">
              Browse canteens
            </router-link>
          </template>
        </BaseCard>

        <div v-else class="seu-grid-2">
          <BaseCard v-for="order in filteredOrders" :key="order.orderId">
            <template #header>
              <div class="seu-between">
                <div>
                  <h2 class="order-title">{{ cleanStallName(order.stallName) }}</h2>
                  <p class="seu-muted" style="margin: 0.15rem 0 0">{{ order.canteenName }}</p>
                </div>
                <StatusBadge :status="order.status" />
              </div>
            </template>

            <div class="seu-subpanel seu-stack-sm">
              <div class="seu-between">
                <span class="seu-muted">Destination</span>
                <span style="font-size: 0.88rem; font-weight: 600">{{ cleanAddress(order.dropOffAddress) }}</span>
              </div>
              <div class="seu-between">
                <span class="seu-muted">Runner</span>
                <span style="font-size: 0.88rem; font-weight: 600">
                  {{ order.runnerPseudonym || "Waiting" }}
                </span>
              </div>
              <div class="seu-between">
                <span class="seu-muted">Total</span>
                <strong class="mono" style="color: var(--brand-primary)">
                  ¥{{ order.totalHeldAmount.toFixed(2) }}
                </strong>
              </div>
            </div>

            <template #footer>
              <div class="seu-between" style="justify-content: flex-end">
                <router-link
                  :to="{ name: 'ClientOrderItem', params: { id: order.orderId } }"
                  class="seu-btn seu-btn-primary"
                >
                  View order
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
