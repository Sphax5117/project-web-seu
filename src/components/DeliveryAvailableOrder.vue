<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { BaseCard, PageHeader } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState, isRunner } from "@/stores/auth";
import { cleanAddress, cleanStallName, formatSoldOutRule } from "@/utils/format";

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
      <PageHeader title="Available orders" />

      <BaseCard v-if="!isRunner">
        <p class="seu-muted">
          Signed in as <strong>{{ authState.user?.pseudonym || "Guest" }}</strong>. Switch to a runner account on the Home page to accept deliveries.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Switch account
          </router-link>
        </template>
      </BaseCard>

      <template v-else>
        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
        <p v-else-if="loading" class="seu-muted">Loading open orders...</p>

        <BaseCard v-else-if="!orders.length">
          <p class="seu-muted">
            No open orders right now. New requests appear here automatically.
          </p>
        </BaseCard>

        <template v-else>
          <p class="seu-muted" style="margin: 0">
            {{ orders.length }} {{ orders.length === 1 ? "open order" : "open orders" }}
          </p>

          <div class="seu-grid-2">
            <BaseCard v-for="order in orders" :key="order.orderId">
              <template #header>
                <div class="seu-between">
                  <div>
                    <h2 class="pool-title">{{ cleanStallName(order.stallName) }}</h2>
                    <p class="seu-muted" style="margin: 0.15rem 0 0">{{ order.canteenName }}</p>
                  </div>
                  <span class="mono payout-amount">+¥{{ order.deliveryFee.toFixed(2) }}</span>
                </div>
              </template>

              <div class="seu-subpanel seu-stack-sm">
                <div style="font-weight: 600">To {{ cleanAddress(order.dropOffAddress) }}</div>
                <div class="seu-muted" style="font-size: 0.88rem">{{ order.routeSummary }}</div>
                <div class="seu-muted" style="font-size: 0.85rem">
                  Buyer: {{ order.buyerPseudonym }} · If sold out: {{ formatSoldOutRule(order.soldOutStrategy) }}
                </div>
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
                <div class="seu-between" style="justify-content: flex-end">
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    :disabled="acceptingId === order.orderId"
                    @click="acceptOrder(order.orderId)"
                  >
                    {{ acceptingId === order.orderId ? "Accepting..." : "Accept order" }}
                  </button>
                </div>
              </template>
            </BaseCard>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pool-title {
  font-size: 1.22rem;
  margin: 0;
}

.payout-amount {
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--brand-primary);
}

.item-line {
  padding: 0.45rem 0;
  border-bottom: 1px solid var(--border-color);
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
