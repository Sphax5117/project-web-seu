<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import {
  BaseCard,
  CountdownBanner,
  EscrowCard,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import OrderChatPanel from "@/components/shared/OrderChatPanel.vue";
import PhotoUploader from "@/components/shared/PhotoUploader.vue";
import { apiRequest } from "@/services/api";
import { joinOrderRoom, leaveOrderRoom, onSocketEvent } from "@/services/socket";
import { authState, isRunner, refreshUser } from "@/stores/auth";
import { cleanAddress, cleanStallName, formatSoldOutRule } from "@/utils/format";

const activeOrder = ref(null);
const recentRuns = ref([]);
const loading = ref(true);
const busy = ref(false);
const errorMsg = ref("");

const receiptPhotoUrl = ref("");
const dropOffPhotoUrl = ref("");

const secondsLeft = ref(0);
let tickInterval = null;

function syncTimerCountdown() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
  const update = () => {
    if (!activeOrder.value?.timerExpiresAt) {
      secondsLeft.value = 0;
      return;
    }
    secondsLeft.value = Math.max(
      0,
      Math.floor((new Date(activeOrder.value.timerExpiresAt).getTime() - Date.now()) / 1000)
    );
  };
  update();
  if (activeOrder.value?.timerExpiresAt) {
    tickInterval = setInterval(update, 1000);
  }
}

async function fetchActiveRun() {
  if (!isRunner.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest("/orders/runner/active");
    if (activeOrder.value && (!data.activeOrder || data.activeOrder.orderId !== activeOrder.value.orderId)) {
      leaveOrderRoom(activeOrder.value.orderId);
    }
    activeOrder.value = data.activeOrder;
    recentRuns.value = data.recentRuns || [];
    if (activeOrder.value) {
      joinOrderRoom(activeOrder.value.orderId);
    }
    syncTimerCountdown();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function runAction(fn) {
  busy.value = true;
  errorMsg.value = "";
  try {
    await fn();
    await fetchActiveRun();
    await refreshUser();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busy.value = false;
  }
}

function reportSoldOut(orderItemId) {
  runAction(() =>
    apiRequest(`/orders/${activeOrder.value.orderId}/sold-out`, {
      method: "POST",
      body: JSON.stringify({ orderItemId }),
    })
  );
}

function dropOrder() {
  runAction(() => apiRequest(`/orders/${activeOrder.value.orderId}/drop`, { method: "POST" }));
}

function confirmPickup() {
  runAction(() =>
    apiRequest(`/orders/${activeOrder.value.orderId}/pickup`, {
      method: "POST",
      body: JSON.stringify({ receiptPhotoUrl: receiptPhotoUrl.value }),
    })
  );
}

function uploadDropOff() {
  runAction(() =>
    apiRequest(`/orders/${activeOrder.value.orderId}/deliver`, {
      method: "POST",
      body: JSON.stringify({ dropOffPhotoUrl: dropOffPhotoUrl.value }),
    })
  );
}

function simulateTimeout() {
  runAction(() => apiRequest(`/orders/${activeOrder.value.orderId}/expire-timer`, { method: "POST" }));
}

function appendMessage(msg) {
  if (!activeOrder.value?.chat) return;
  if (!activeOrder.value.chat.messages.some((m) => m.messageId === msg.messageId)) {
    activeOrder.value.chat.messages.push(msg);
  }
}

let offOrder = null;
let offChat = null;

onMounted(() => {
  fetchActiveRun();

  offOrder = onSocketEvent("order:updated", ({ orderId }) => {
    if (activeOrder.value && String(orderId) === String(activeOrder.value.orderId)) {
      fetchActiveRun();
    }
  });

  offChat = onSocketEvent("chat:message", ({ orderId, message }) => {
    if (activeOrder.value && String(orderId) === String(activeOrder.value.orderId)) {
      appendMessage(message);
    }
  });
});

onUnmounted(() => {
  if (tickInterval) clearInterval(tickInterval);
  if (activeOrder.value) leaveOrderRoom(activeOrder.value.orderId);
  if (offOrder) offOrder();
  if (offChat) offChat();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader title="Active delivery" />

      <BaseCard v-if="!isRunner">
        <p class="seu-muted">
          Switch to a runner account on the Home page to manage deliveries.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Switch account
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading delivery...</p>

      <template v-else>
        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>

        <BaseCard v-if="!activeOrder">
          <template #header>
            <h2 class="card-h2">No active delivery</h2>
          </template>
          <p class="seu-muted">
            Accept an open order from the pool to start a delivery.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-primary">
              Browse available orders
            </router-link>
          </template>
        </BaseCard>

        <template v-else>
          <!-- Sold-Out 90s Timer -->
          <CountdownBanner
            v-if="activeOrder.status === 'SOLD_OUT_90S'"
            title="Waiting for replacement choice"
            description="Wait at the window for 90s while the buyer picks another dish or cancels."
            :seconds-left="secondsLeft"
            :total-seconds="90"
            :urgent="true"
          >
            <template #actions>
              <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
                Skip 90s timer
              </button>
            </template>
          </CountdownBanner>

          <!-- 15m Buyer Confirmation -->
          <CountdownBanner
            v-if="activeOrder.status === 'DELIVERED_PENDING_CONFIRMATION'"
            title="Waiting for buyer confirmation"
            description="Funds release to your Campus Card once the buyer confirms, or after 15 minutes."
            :seconds-left="secondsLeft"
            :total-seconds="900"
            :urgent="false"
          >
            <template #actions>
              <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
                Skip 15m timer
              </button>
            </template>
          </CountdownBanner>

          <div class="seu-grid-2">
            <!-- Left Column: Runner Workflow -->
            <div class="seu-stack">
              <BaseCard>
                <template #header>
                  <div class="seu-between">
                    <div>
                      <h2 class="card-h2">{{ cleanStallName(activeOrder.stall.stallName) }}</h2>
                      <p class="seu-muted" style="margin: 0.2rem 0 0">
                        {{ activeOrder.stall.canteenName }} · Buyer: {{ activeOrder.buyerPseudonym }} · If sold out: {{ formatSoldOutRule(activeOrder.soldOutStrategy) }}
                      </p>
                      <p v-if="activeOrder.deliveryNote" style="margin: 0.25rem 0 0; color: var(--brand-primary); font-size: 0.9rem">
                        Note: {{ activeOrder.deliveryNote }}
                      </p>
                    </div>
                    <StatusBadge :status="activeOrder.status" />
                  </div>
                </template>

                <!-- Step 1: ACCEPTED — At Canteen Window -->
                <div v-if="activeOrder.status === 'ACCEPTED'" class="seu-stack">
                  <div class="seu-stack-sm">
                    <span class="seu-label">Items at window</span>
                    <div
                      v-for="item in activeOrder.items"
                      :key="item.orderItemId"
                      class="seu-subpanel seu-between"
                    >
                      <div>
                        <strong class="mono">{{ item.quantity }}×</strong> {{ item.itemName }}
                        <span class="mono seu-muted" style="margin-left: 0.45rem">
                          ¥{{ (item.unitPrice * item.quantity).toFixed(2) }}
                        </span>
                      </div>
                      <button
                        type="button"
                        class="seu-btn seu-btn-danger seu-btn-sm"
                        :disabled="busy"
                        @click="reportSoldOut(item.orderItemId)"
                      >
                        Sold out
                      </button>
                    </div>
                  </div>

                  <PhotoUploader
                    v-model="receiptPhotoUrl"
                    kind="receipt"
                    label="Receipt photo"
                  />

                  <div class="seu-btn-row">
                    <button
                      type="button"
                      class="seu-btn seu-btn-primary"
                      :disabled="busy || !receiptPhotoUrl"
                      @click="confirmPickup"
                    >
                      Confirm pickup
                    </button>
                    <button
                      type="button"
                      class="seu-btn seu-btn-secondary"
                      :disabled="busy"
                      @click="dropOrder"
                    >
                      Drop order
                    </button>
                  </div>
                </div>

                <!-- Step 2: PICKED_UP — Dorm Delivery -->
                <div v-else-if="activeOrder.status === 'PICKED_UP'" class="seu-stack">
                  <div class="seu-subpanel seu-stack-sm">
                    <div class="seu-between">
                      <strong>Delivery route</strong>
                      <span class="mono" style="font-size: 0.84rem; color: var(--brand-primary); font-weight: 700">
                        {{ activeOrder.route.distanceMeters }}m · ~{{ activeOrder.route.walkMinutes }} min
                      </span>
                    </div>
                    <div class="seu-muted" style="font-size: 0.9rem">
                      To <strong>{{ cleanAddress(activeOrder.dropOffAddress) }}</strong>
                    </div>
                    <ol class="directions-list">
                      <li v-for="(step, idx) in activeOrder.route.landmarks || []" :key="idx">
                        {{ step }}
                      </li>
                    </ol>
                  </div>

                  <PhotoUploader
                    v-model="dropOffPhotoUrl"
                    kind="dropoff"
                    label="Drop-off photo"
                  />

                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    :disabled="busy || !dropOffPhotoUrl"
                    @click="uploadDropOff"
                  >
                    Mark delivered
                  </button>
                </div>

                <!-- Step 3: DELIVERED_PENDING_CONFIRMATION / SOLD_OUT_90S summary -->
                <div v-else class="seu-subpanel seu-stack-sm">
                  <div class="seu-between">
                    <strong>Drop-off</strong>
                    <span class="mono" style="font-size: 0.84rem; color: var(--brand-primary); font-weight: 700">
                      {{ activeOrder.route.distanceMeters }}m · ~{{ activeOrder.route.walkMinutes }} min
                    </span>
                  </div>
                  <div style="font-size: 0.92rem">{{ cleanAddress(activeOrder.dropOffAddress) }}</div>
                </div>
              </BaseCard>

              <EscrowCard
                :seu-id="authState.user.seuId"
                :food-cost="activeOrder.totalFoodCost"
                :delivery-fee="activeOrder.deliveryFee"
                :escrow-status="activeOrder.escrow?.escrowStatus || 'HELD'"
                :transaction-id="activeOrder.escrow?.transactionId || ''"
                note="Released to your Campus Card once the buyer confirms."
              />
            </div>

            <!-- Right Column: Chat -->
            <BaseCard>
              <template #header>
                <h2 class="card-h2">Chat</h2>
              </template>

              <OrderChatPanel
                :order-id="activeOrder.orderId"
                :buyer-pseudonym="activeOrder.buyerPseudonym"
                :runner-pseudonym="activeOrder.runnerPseudonym"
                :is-active="activeOrder.chat?.isActive"
                :messages="activeOrder.chat?.messages || []"
                @message-sent="appendMessage"
              />
            </BaseCard>
          </div>
        </template>

        <!-- Recent Deliveries -->
        <BaseCard v-if="recentRuns.length">
          <template #header>
            <h2 class="card-h2">Recent deliveries</h2>
          </template>
          <div class="seu-stack-sm">
            <div v-for="run in recentRuns" :key="run.orderId" class="seu-subpanel seu-between">
              <div>
                <strong>{{ cleanStallName(run.stallName) }}</strong>
                <span class="seu-muted" style="margin-left: 0.5rem">{{ cleanAddress(run.dropOffAddress) }}</span>
              </div>
              <div class="seu-row">
                <StatusBadge :status="run.status" />
                <span class="mono" style="font-weight: 700; color: var(--brand-primary)">
                  {{
                    run.compensationAmount > 0
                      ? `+¥${run.compensationAmount.toFixed(2)}`
                      : `+¥${run.deliveryFee.toFixed(2)}`
                  }}
                </span>
              </div>
            </div>
          </div>
        </BaseCard>
      </template>
    </div>
  </div>
</template>

<style scoped>
.card-h2 {
  font-size: 1.25rem;
  margin: 0;
}

.directions-list {
  margin: 0.25rem 0 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-weight: 600;
}
</style>
