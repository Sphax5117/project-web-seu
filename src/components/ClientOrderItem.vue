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
import { authState, pushToast, refreshUser, setLatestOrderId } from "@/stores/auth";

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
  { key: "PENDING", label: "Pending Pool" },
  { key: "ACCEPTED", label: "Runner Accepted" },
  { key: "PICKED_UP", label: "Picked Up" },
  { key: "DELIVERED_PENDING_CONFIRMATION", label: "At Drop-Off" },
  { key: "COMPLETED", label: "Settled" },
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

async function runAction(fn, successMsg) {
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
    if (successMsg) pushToast("Order Updated", successMsg, "escrow");
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busy.value = false;
  }
}

function cancelOrder() {
  runAction(
    () => apiRequest(`/orders/${order.value.orderId}/cancel`, { method: "POST" }),
    "Order cancelled and Campus Card balance updated."
  );
}

function chooseReplacement(replacementMenuItemId) {
  runAction(
    () =>
      apiRequest(`/orders/${order.value.orderId}/substitute`, {
        method: "POST",
        body: JSON.stringify({
          orderItemId: soldOutItem.value.orderItemId,
          replacementMenuItemId,
        }),
      }),
    "Replacement confirmed! Runner notified."
  );
}

function confirmReceipt() {
  runAction(
    () => apiRequest(`/orders/${order.value.orderId}/confirm`, { method: "POST" }),
    "Receipt confirmed! Escrow funds released to runner."
  );
}

function submitDispute() {
  runAction(
    () =>
      apiRequest(`/orders/${order.value.orderId}/dispute`, {
        method: "POST",
        body: JSON.stringify({
          reason: disputeReason.value,
          evidencePhotoUrl: disputePhotoUrl.value,
        }),
      }),
    "Dispute submitted. Escrow frozen for Admin arbitration."
  );
  showDisputeForm.value = false;
}

function simulateTimeout() {
  runAction(
    () => apiRequest(`/orders/${order.value.orderId}/expire-timer`, { method: "POST" }),
    "SystemTimer timeout executed."
  );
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
        :eyebrow="order ? `ORDER #${order.orderId} · LIVE TRACKING` : 'ORDER DETAIL'"
        :title="order ? `${order.stall.stallName}` : 'Live Order Tracker'"
        :subtitle="order ? `${order.stall.canteenName} → ${order.dropOffAddress}` : ''"
      >
        <template #actions>
          <router-link :to="{ name: 'ClientOrderList' }" class="seu-btn seu-btn-secondary">
            ← All Orders
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Please sign in to inspect and manage this order.</p>
        <template #footer>
          <button type="button" class="seu-btn seu-btn-primary" @click="router.push({ name: 'HomePage' })">
            Sign In on Home →
          </button>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading order status from MySQL...</p>

      <BaseCard v-else-if="errorMsg && !order" variant="danger">
        <p style="margin: 0">{{ errorMsg }}</p>
      </BaseCard>

      <template v-else-if="order">
        <!-- Lifecycle Stepper -->
        <BaseCard>
          <div class="seu-between">
            <div class="stepper">
              <div
                v-for="(step, idx) in LIFECYCLE_STEPS"
                :key="step.key"
                class="step-chip"
                :class="{
                  'is-done': idx <= activeStepIndex && order.status !== 'CANCELLED',
                }"
              >
                <span class="mono step-idx">{{ idx + 1 }}</span>
                <span>{{ step.label }}</span>
              </div>
            </div>
            <StatusBadge :status="order.status" />
          </div>
          <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
        </BaseCard>

        <!-- UC-03: 90s Sold-Out Live Prompt Banner -->
        <CountdownBanner
          v-if="order.status === 'SOLD_OUT_90S' && soldOutItem"
          :title="`Sold Out at Window: ${soldOutItem.itemName}`"
          description="Pick another available dish from the same stall within 90 seconds, or cancel (runner receives ¥1.50 walking compensation)."
          :seconds-left="secondsLeft"
          :total-seconds="90"
          :urgent="true"
          tag="SOLD_OUT_90S"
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
                      ¥{{ alt.price.toFixed(2) }} (Diff:
                      {{ alt.price - soldOutItem.unitPrice >= 0 ? "+" : "" }}¥{{
                        (alt.price - soldOutItem.unitPrice).toFixed(2)
                      }})
                    </div>
                  </div>
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary seu-btn-sm"
                    :disabled="busy"
                    @click="chooseReplacement(alt.itemId)"
                  >
                    Swap Dish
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
                  Cancel Order (¥1.50 Walking Fee)
                </button>
                <button
                  type="button"
                  class="seu-btn seu-btn-ghost seu-btn-sm"
                  :disabled="busy"
                  @click="simulateTimeout"
                >
                  Simulate 90s Timeout (Demo)
                </button>
              </div>
            </div>
          </template>
        </CountdownBanner>

        <!-- UC-05: 15-Minute Delivery Confirmation Banner -->
        <CountdownBanner
          v-if="order.status === 'DELIVERED_PENDING_CONFIRMATION'"
          title="Your meal has arrived! Confirm receipt within 15 minutes."
          :description="`Runner ${order.runnerPseudonym} uploaded drop-off proof at ${order.dropOffAddress}. Confirm to release escrow, or report a problem with photo evidence.`"
          :seconds-left="secondsLeft"
          :total-seconds="900"
          :urgent="false"
          tag="DELIVERED_15M"
        >
          <template #actions>
            <button type="button" class="seu-btn seu-btn-primary" :disabled="busy" @click="confirmReceipt">
              Confirm Receipt &amp; Release Escrow
            </button>
            <button
              type="button"
              class="seu-btn seu-btn-danger"
              :disabled="busy"
              @click="showDisputeForm = !showDisputeForm"
            >
              Report Problem (Freeze Escrow)
            </button>
            <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
              Simulate 15m Auto-Release (Demo)
            </button>
          </template>
        </CountdownBanner>

        <!-- Inline Dispute Submission Form -->
        <BaseCard v-if="showDisputeForm && order.status === 'DELIVERED_PENDING_CONFIRMATION'" variant="danger">
          <template #header>
            <div>
              <span class="seu-eyebrow">UC-05 ALT · FREEZE ESCROW &amp; DISPUTE</span>
              <h2 class="card-h2">Report Missing or Damaged Order</h2>
            </div>
          </template>

          <label class="seu-field">
            <span class="seu-label">What happened?</span>
            <textarea v-model="disputeReason" class="seu-textarea" />
          </label>

          <PhotoUploader
            v-model="disputePhotoUrl"
            kind="dispute"
            label="Evidence Photo (Required)"
          />

          <template #footer>
            <div class="seu-btn-row">
              <button
                type="button"
                class="seu-btn seu-btn-danger"
                :disabled="busy || !disputePhotoUrl"
                @click="submitDispute"
              >
                Submit Dispute &amp; Freeze Escrow
              </button>
              <button type="button" class="seu-btn seu-btn-ghost" @click="showDisputeForm = false">
                Cancel
              </button>
            </div>
          </template>
        </BaseCard>

        <div class="seu-grid-2">
          <!-- Left Column: Items, Escrow, Proofs -->
          <div class="seu-stack">
            <BaseCard>
              <template #header>
                <div class="seu-between">
                  <div>
                    <span class="seu-eyebrow">ORDER SUMMARY</span>
                    <h2 class="card-h2">Items &amp; Destination</h2>
                  </div>
                  <StatusBadge :status="order.soldOutStrategy" />
                </div>
              </template>

              <div class="seu-stack-sm">
                <div v-for="item in order.items" :key="item.orderItemId" class="seu-subpanel seu-between">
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
                  <span class="seu-muted">Buyer Pseudonym</span>
                  <strong class="mono">{{ order.buyerPseudonym }}</strong>
                </div>
                <div class="seu-between">
                  <span class="seu-muted">Runner Pseudonym</span>
                  <strong class="mono">{{ order.runnerPseudonym || "Waiting in Pool..." }}</strong>
                </div>
                <div class="seu-between">
                  <span class="seu-muted">Drop-Off Spot</span>
                  <strong class="mono">{{ order.dropOffAddress }}</strong>
                </div>
                <div v-if="order.deliveryNote" class="seu-between">
                  <span class="seu-muted">Delivery Note</span>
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
                    Cancel Free &amp; Refund Escrow
                  </button>
                </template>
              </EscrowCard>
            </BaseCard>

            <!-- Proof Photos Card -->
            <BaseCard v-if="order.proof || order.dispute">
              <template #header>
                <div>
                  <span class="seu-eyebrow">VERIFICATION EVIDENCE</span>
                  <h2 class="card-h2">Canteen Receipt &amp; Drop-Off Photos</h2>
                </div>
              </template>

              <div class="seu-grid-2-tight">
                <div v-if="order.proof?.receiptPhotoUrl" class="proof-box">
                  <span class="seu-label">Canteen Receipt</span>
                  <img :src="order.proof.receiptPhotoUrl" alt="Canteen receipt proof" />
                </div>
                <div v-if="order.proof?.dropOffPhotoUrl" class="proof-box">
                  <span class="seu-label">Dorm Drop-Off Proof</span>
                  <img :src="order.proof.dropOffPhotoUrl" alt="Drop-off proof" />
                </div>
              </div>

              <div v-if="order.dispute" class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <strong>Dispute #{{ order.dispute.disputeId }}</strong>
                  <StatusBadge :status="order.dispute.status" />
                </div>
                <p class="seu-muted" style="margin: 0">{{ order.dispute.reason }}</p>
                <p v-if="order.dispute.resolutionDecision" class="mono" style="margin: 0; color: var(--success-fg)">
                  Admin Decision: {{ order.dispute.resolutionDecision }}
                </p>
              </div>
            </BaseCard>
          </div>

          <!-- Right Column: Anonymous Pseudonym Chat -->
          <BaseCard>
            <template #header>
              <div>
                <span class="seu-eyebrow">PRIVACY-FIRST COORDINATION</span>
                <h2 class="card-h2">Anonymous Pseudonym Chat</h2>
              </div>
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
  gap: 0.6rem;
}

.step-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.75rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
  color: var(--text-muted);
  font-size: 0.82rem;
  font-weight: 600;
}

.step-chip.is-done {
  background: var(--escrow-bg);
  border-color: var(--escrow-border);
  color: var(--escrow-fg);
}

.step-idx {
  font-weight: 700;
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
