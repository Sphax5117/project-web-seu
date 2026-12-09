<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState, isRunner, pushToast } from "@/stores/auth";

const router = useRouter();
const orders = ref([]);
const loading = ref(true);
const acceptingId = ref("");
const errorMsg = ref("");

async function fetchPool() {
  if (!isRunner.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest("/orders/available");
    orders.value = data.orders || [];
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function acceptOrder(orderId) {
  acceptingId.value = orderId;
  errorMsg.value = "";
  try {
    await apiRequest(`/orders/${orderId}/accept`, { method: "POST" });
    pushToast("Order Claimed", `You accepted Order #${orderId}. Anonymous chat opened.`, "brand");
    router.push({ name: "DeliveryCurrentOrder" });
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    acceptingId.value = "";
  }
}

let offPool = null;
onMounted(() => {
  fetchPool();
  offPool = onSocketEvent("pool:updated", fetchPool);
});

onUnmounted(() => {
  if (offPool) offPool();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        eyebrow="MODULE 2 · UC-02 · OPEN RUNNER POOL"
        title="Available Campus Delivery Orders"
        subtitle="Accept open orders along your walking route from Jiulonghu canteens to student dorms. Pseudonyms keep both parties private."
      >
        <template #actions>
          <router-link :to="{ name: 'DeliveryCurrentOrder' }" class="seu-btn seu-btn-secondary">
            Active Delivery →
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!isRunner">
        <p class="seu-muted">
          You are currently signed in as
          <strong class="mono">{{ authState.user?.pseudonym || "Guest" }}</strong>.
          Sign in with a verified Delivering Runner account (such as <code class="mono">GinkgoRunner_07</code>) on the Home page to claim orders.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Switch to Runner Account →
          </router-link>
        </template>
      </BaseCard>

      <template v-else>
        <div class="seu-between">
          <span class="seu-muted mono" style="font-size: 0.85rem">
            {{ orders.length }} pending order(s) in Jiulonghu open pool
          </span>
          <button type="button" class="seu-btn seu-btn-secondary seu-btn-sm" @click="fetchPool">
            Refresh Pool
          </button>
        </div>

        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
        <p v-else-if="loading" class="seu-muted">Checking open orders...</p>

        <BaseCard v-else-if="!orders.length">
          <p class="seu-muted">
            No open orders are waiting right now. Leave this tab open — new orders placed by students appear automatically via Socket.IO.
          </p>
        </BaseCard>

        <div v-else class="seu-grid-2">
          <BaseCard v-for="order in orders" :key="order.orderId">
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">ORDER #{{ order.orderId }}</span>
                  <h2 class="pool-title">{{ order.canteenName }} → {{ order.stallName }}</h2>
                  <p class="seu-muted" style="margin: 0.2rem 0 0">
                    Buyer: <strong class="mono">{{ order.buyerPseudonym }}</strong> · {{ order.dropOffAddress }}
                  </p>
                </div>
                <span class="payout-pill mono">+¥{{ order.deliveryFee.toFixed(2) }}</span>
              </div>
            </template>

            <div class="seu-subpanel seu-between">
              <StatusBadge status="CAMPUS ROUTE" tone="brand" />
              <span class="mono" style="font-size: 0.84rem; color: var(--brand-primary); font-weight: 700">
                {{ order.routeSummary }}
              </span>
            </div>

            <div class="seu-stack-sm">
              <div v-for="(item, idx) in order.items" :key="idx" class="seu-between item-line">
                <span>
                  <strong class="mono">{{ item.quantity }}×</strong> {{ item.itemName }}
                </span>
                <span class="mono">¥{{ (item.unitPrice * item.quantity).toFixed(2) }}</span>
              </div>
            </div>

            <template #footer>
              <div class="seu-between">
                <StatusBadge :status="order.soldOutStrategy" />
                <button
                  type="button"
                  class="seu-btn seu-btn-primary"
                  :disabled="acceptingId === order.orderId"
                  @click="acceptOrder(order.orderId)"
                >
                  {{
                    acceptingId === order.orderId
                      ? "Claiming..."
                      : `Accept Order (+¥${order.deliveryFee.toFixed(2)})`
                  }}
                </button>
              </div>
            </template>
          </BaseCard>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pool-title {
  font-size: 1.22rem;
  margin: 0;
}

.payout-pill {
  padding: 0.4rem 0.9rem;
  border-radius: var(--radius-pill);
  background: var(--brand-soft);
  color: var(--brand-primary);
  border: 1px solid var(--escrow-border);
  font-weight: 700;
  font-size: 1rem;
}

.item-line {
  padding: 0.45rem 0;
  border-bottom: 1px dashed var(--border-color);
  font-size: 0.92rem;
}

.item-line:last-child {
  border-bottom: none;
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-weight: 600;
}
</style>
