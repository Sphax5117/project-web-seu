<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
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
import { authState, refreshUser, setLatestOrderId } from "@/stores/auth";
import { cleanAddress, cleanStallName, formatSoldOutRule } from "@/utils/format";

const route = useRoute();
const router = useRouter();

const order = ref(null);
const loading = ref(true);
const busy = ref(false);
const errorMsg = ref("");

const showDisputeForm = ref(false);
const disputeReason = ref("Food arrived damaged / missing item.");
const disputePhotoUrl = ref("");

const secondsLeft = ref(0);
let tickInterval = null;

const LIFECYCLE_STEPS = [
  { key: "PENDING", label: "Placed" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "PICKED_UP", label: "Picked up" },
  { key: "DELIVERED_PENDING_CONFIRMATION", label: "Delivered" },
  { key: "COMPLETED", label: "Done" },
];

const activeStepIndex = computed(() => {
  if (!order.value) return 0;
  const st = order.value.status;
  if (st === "SOLD_OUT_90S") return 1;
  if (st === "DISPUTED") return 3;
  const idx = LIFECYCLE_STEPS.findIndex((s) => s.key === st);
  return idx === -1 ? 0 : idx;
});

const soldOutItem = computed(() => order.value?.items?.find((i) => i.isSoldOut) || null);

const replacementChoices = computed(() => {
  if (!order.value || !soldOutItem.value) return [];
  return (order.value.replacementCatalog || []).filter(
    (m) => m.itemId !== soldOutItem.value.primaryItemId
  );
});

function syncTimerCountdown() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
  const update = () => {
    if (!order.value?.timerExpiresAt) {
      secondsLeft.value = 0;
      return;
    }
    const diff = Math.max(0, Math.floor((new Date(order.value.timerExpiresAt).getTime() - Date.now()) / 1000));
    secondsLeft.value = diff;
  };
  update();
  if (order.value?.timerExpiresAt) {
    tickInterval = setInterval(update, 1000);
  }
}

async function fetchOrder(id) {
  if (!authState.user) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest(`/orders/${id}`);
    order.value = data.order;
    setLatestOrderId(data.order.orderId);
    joinOrderRoom(data.order.orderId);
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
    const data = await fn();
    if (data?.order) {
      order.value = data.order;
      syncTimerCountdown();
    } else {
      await fetchOrder(route.params.id);
    }
    await refreshUser();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busy.value = false;
  }
}

function cancelOrder() {
  runAction(() => apiRequest(`/orders/${order.value.orderId}/cancel`, { method: "POST" }));
}

function chooseReplacement(replacementMenuItemId) {
  runAction(() =>
    apiRequest(`/orders/${order.value.orderId}/substitute`, {
      method: "POST",
      body: JSON.stringify({
        orderItemId: soldOutItem.value.orderItemId,
        replacementMenuItemId,
      }),
    })
  );
}

function confirmReceipt() {
  runAction(() => apiRequest(`/orders/${order.value.orderId}/confirm`, { method: "POST" }));
}

function submitDispute() {
  runAction(() =>
    apiRequest(`/orders/${order.value.orderId}/dispute`, {
      method: "POST",
      body: JSON.stringify({
        reason: disputeReason.value,
        evidencePhotoUrl: disputePhotoUrl.value,
      }),
    })
  );
  showDisputeForm.value = false;
}

function simulateTimeout() {
  runAction(() => apiRequest(`/orders/${order.value.orderId}/expire-timer`, { method: "POST" }));
}

function appendMessage(msg) {
  if (!order.value?.chat) return;
  if (!order.value.chat.messages.some((m) => m.messageId === msg.messageId)) {
    order.value.chat.messages.push(msg);
  }
}

let offOrder = null;
let offChat = null;

onMounted(() => {
  const id = route.params.id || "1";
  fetchOrder(id);

  offOrder = onSocketEvent("order:updated", ({ orderId }) => {
    if (order.value && String(orderId) === String(order.value.orderId)) {
      fetchOrder(order.value.orderId);
    }
  });

  offChat = onSocketEvent("chat:message", ({ orderId, message }) => {
    if (order.value && String(orderId) === String(order.value.orderId)) {
      appendMessage(message);
    }
  });
});

watch(
  () => route.params.id,
  (nextId, prevId) => {
    if (prevId) leaveOrderRoom(prevId);
    if (nextId) fetchOrder(nextId);
  }
);

onUnmounted(() => {
  if (tickInterval) clearInterval(tickInterval);
  if (order.value) leaveOrderRoom(order.value.orderId);
  if (offOrder) offOrder();
  if (offChat) offChat();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        :title="order ? cleanStallName(order.stall.stallName) : 'Order'"
        :subtitle="order ? `Order ${order.orderId} · ${order.stall.canteenName}` : ''"
      >
        <template #actions>
          <router-link :to="{ name: 'ClientOrderList' }" class="seu-btn seu-btn-secondary">
            ← Orders
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Sign in to view this order.</p>
        <template #footer>
          <button type="button" class="seu-btn seu-btn-primary" @click="router.push({ name: 'HomePage' })">
            Sign in
          </button>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading order...</p>

      <BaseCard v-else-if="errorMsg && !order" variant="danger">
        <p style="margin: 0">{{ errorMsg }}</p>
      </BaseCard>

      <template v-else-if="order">
        <!-- Order Progress -->
        <BaseCard>
          <div class="seu-between">
            <div class="stepper">
              <div
                v-for="(step, idx) in LIFECYCLE_STEPS"
                :key="step.key"
                class="step-item"
                :class="{
                  'is-done': idx <= activeStepIndex && order.status !== 'CANCELLED',
                }"
              >
                <span class="mono step-dot">{{ idx + 1 }}</span>
                <span>{{ step.label }}</span>
              </div>
            </div>
            <StatusBadge :status="order.status" />
          </div>
          <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
        </BaseCard>

        <!-- 90s Sold-Out Live Prompt -->
        <CountdownBanner
          v-if="order.status === 'SOLD_OUT_90S' && soldOutItem"
          :title="`Sold out: ${soldOutItem.itemName}`"
          description="Pick a replacement within 90s or cancel (¥1.50 runner fee)."
          :seconds-left="secondsLeft"
          :total-seconds="90"
          :urgent="true"
        >
          <template #actions>
            <div class="seu-stack" style="width: 100%">
              <div class="replacement-grid">
                <div
                  v-for="alt in replacementChoices"
                  :key="alt.itemId"
                  class="replacement-card"
                >
                  <div>
                    <strong>{{ alt.name }}</strong>
                    <div class="mono seu-muted" style="font-size: 0.82rem">
                      ¥{{ alt.price.toFixed(2) }}
                    </div>
                  </div>
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary seu-btn-sm"
                    :disabled="busy"
                    @click="chooseReplacement(alt.itemId)"
                  >
                    Swap
                  </button>
                </div>
              </div>
              <div class="seu-btn-row">
                <button
                  type="button"
                  class="seu-btn seu-btn-danger seu-btn-sm"
                  :disabled="busy"
                  @click="cancelOrder"
                >
                  Cancel order (¥1.50 fee)
                </button>
                <button
                  type="button"
                  class="seu-btn seu-btn-ghost seu-btn-sm"
                  :disabled="busy"
                  @click="simulateTimeout"
                >
                  Skip 90s timer
                </button>
              </div>
            </div>
          </template>
        </CountdownBanner>

        <!-- 15-Minute Delivery Confirmation -->
        <CountdownBanner
          v-if="order.status === 'DELIVERED_PENDING_CONFIRMATION'"
          title="Meal delivered"
          :description="`${order.runnerPseudonym} left your order at ${cleanAddress(order.dropOffAddress)}. Confirm within 15 minutes.`"
          :seconds-left="secondsLeft"
          :total-seconds="900"
          :urgent="false"
        >
          <template #actions>
            <button type="button" class="seu-btn seu-btn-primary" :disabled="busy" @click="confirmReceipt">
              Confirm receipt
            </button>
            <button
              type="button"
              class="seu-btn seu-btn-danger"
              :disabled="busy"
              @click="showDisputeForm = !showDisputeForm"
            >
              Report problem
            </button>
            <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
              Skip 15m timer
            </button>
          </template>
        </CountdownBanner>

        <!-- Dispute Submission Form -->
        <BaseCard v-if="showDisputeForm && order.status === 'DELIVERED_PENDING_CONFIRMATION'" variant="danger">
          <template #header>
            <h2 class="card-h2">Report a problem</h2>
          </template>

          <label class="seu-field">
            <span class="seu-label">Describe the issue</span>
            <textarea v-model="disputeReason" class="seu-textarea" />
          </label>

          <PhotoUploader
            v-model="disputePhotoUrl"
            kind="dispute"
            label="Photo evidence"
          />

          <template #footer>
            <div class="seu-btn-row">
              <button
                type="button"
                class="seu-btn seu-btn-danger"
                :disabled="busy || !disputePhotoUrl"
                @click="submitDispute"
              >
                Submit dispute
              </button>
              <button type="button" class="seu-btn seu-btn-ghost" @click="showDisputeForm = false">
                Cancel
              </button>
            </div>
          </template>
        </BaseCard>

        <div class="seu-grid-2">
          <!-- Left Column: Items, Escrow, Photos -->
          <div class="seu-stack">
            <BaseCard>
              <template #header>
                <h2 class="card-h2">Order details</h2>
              </template>

              <div class="order-items-list">
                <div v-for="item in order.items" :key="item.orderItemId" class="order-item-row">
                  <div>
                    <span class="mono">{{ item.quantity }}×</span> {{ item.itemName }}
                  </div>
                  <div class="seu-row">
                    <StatusBadge v-if="item.isSoldOut" status="SOLD_OUT" />
                    <strong class="mono">¥{{ (item.unitPrice * item.quantity).toFixed(2) }}</strong>
                  </div>
                </div>
              </div>

              <div class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <span class="seu-muted">Runner</span>
                  <span style="font-weight: 600">{{ order.runnerPseudonym || "Waiting" }}</span>
                </div>
                <div class="seu-between">
                  <span class="seu-muted">Drop-off</span>
                  <span style="font-weight: 600">{{ cleanAddress(order.dropOffAddress) }}</span>
                </div>
                <div class="seu-between">
                  <span class="seu-muted">If sold out</span>
                  <span>{{ formatSoldOutRule(order.soldOutStrategy) }}</span>
                </div>
                <div v-if="order.deliveryNote" class="seu-between">
                  <span class="seu-muted">Note</span>
                  <span>{{ order.deliveryNote }}</span>
                </div>
              </div>

              <EscrowCard
                :seu-id="authState.user.seuId"
                :food-cost="order.totalFoodCost"
                :delivery-fee="order.deliveryFee"
                :escrow-status="order.escrow?.escrowStatus || 'HELD'"
                :transaction-id="order.escrow?.transactionId || ''"
              >
                <template v-if="order.status === 'PENDING'" #actions>
                  <button
                    type="button"
                    class="seu-btn seu-btn-danger"
                    :disabled="busy"
                    @click="cancelOrder"
                  >
                    Cancel order
                  </button>
                </template>
              </EscrowCard>
            </BaseCard>

            <BaseCard v-if="order.proof || order.dispute">
              <template #header>
                <h2 class="card-h2">Photos</h2>
              </template>

              <div class="seu-grid-2-tight">
                <div v-if="order.proof?.receiptPhotoUrl" class="proof-box">
                  <span class="seu-label">Receipt</span>
                  <img :src="order.proof.receiptPhotoUrl" alt="Receipt" />
                </div>
                <div v-if="order.proof?.dropOffPhotoUrl" class="proof-box">
                  <span class="seu-label">Drop-off</span>
                  <img :src="order.proof.dropOffPhotoUrl" alt="Drop-off" />
                </div>
              </div>

              <div v-if="order.dispute" class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <strong>Dispute {{ order.dispute.disputeId }}</strong>
                  <StatusBadge :status="order.dispute.status" />
                </div>
                <p class="seu-muted" style="margin: 0">{{ order.dispute.reason }}</p>
                <p v-if="order.dispute.resolutionDecision" style="margin: 0; color: var(--success-fg); font-weight: 600">
                  Resolution: {{ order.dispute.resolutionDecision }}
                </p>
              </div>
            </BaseCard>
          </div>

          <!-- Right Column: Chat -->
          <BaseCard>
            <template #header>
              <h2 class="card-h2">Chat</h2>
            </template>

            <OrderChatPanel
              :order-id="order.orderId"
              :buyer-pseudonym="order.buyerPseudonym"
              :runner-pseudonym="order.runnerPseudonym"
              :is-active="order.chat?.isActive"
              :messages="order.chat?.messages || []"
              @message-sent="appendMessage"
            />
          </BaseCard>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.card-h2 {
  font-size: 1.25rem;
  margin: 0;
}

.stepper {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
}

.step-item {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--text-muted);
  font-size: 0.88rem;
  font-weight: 600;
}

.step-item.is-done {
  color: var(--brand-primary);
}

.step-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
  font-size: 0.76rem;
  font-weight: 700;
}

.step-item.is-done .step-dot {
  background: var(--brand-primary);
  border-color: var(--brand-primary);
  color: var(--brand-primary-fg);
}

.order-items-list {
  display: flex;
  flex-direction: column;
}

.order-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--border-color);
}

.order-item-row:last-child {
  border-bottom: none;
}

.replacement-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
}

.replacement-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
}

.seu-grid-2-tight {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.proof-box {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.proof-box img {
  width: 100%;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-weight: 600;
}
</style>
