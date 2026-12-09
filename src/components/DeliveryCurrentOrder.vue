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
import { authState, isRunner, pushToast, refreshUser } from "@/stores/auth";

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

async function runAction(fn, toastText) {
  busy.value = true;
  errorMsg.value = "";
  try {
    await fn();
    await fetchActiveRun();
    await refreshUser();
    if (toastText) pushToast("Runner Update", toastText, "brand");
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busy.value = false;
  }
}

function reportSoldOut(orderItemId) {
  runAction(
    () =>
      apiRequest(`/orders/${activeOrder.value.orderId}/sold-out`, {
        method: "POST",
        body: JSON.stringify({ orderItemId }),
      }),
    "Sold-out strategy executed."
  );
}

function dropOrder() {
  runAction(
    () => apiRequest(`/orders/${activeOrder.value.orderId}/drop`, { method: "POST" }),
    "Order returned to open pool."
  );
}

function confirmPickup() {
  runAction(
    () =>
      apiRequest(`/orders/${activeOrder.value.orderId}/pickup`, {
        method: "POST",
        body: JSON.stringify({ receiptPhotoUrl: receiptPhotoUrl.value }),
      }),
    "Canteen receipt uploaded. Navigate to dorm!"
  );
}

function uploadDropOff() {
  runAction(
    () =>
      apiRequest(`/orders/${activeOrder.value.orderId}/deliver`, {
        method: "POST",
        body: JSON.stringify({ dropOffPhotoUrl: dropOffPhotoUrl.value }),
      }),
    "Drop-off proof uploaded! 15-minute buyer timer started."
  );
}

function simulateTimeout() {
  runAction(
    () => apiRequest(`/orders/${activeOrder.value.orderId}/expire-timer`, { method: "POST" }),
    "SystemTimer timeout executed."
  );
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
      <PageHeader
        eyebrow="MODULE 2 · UC-02 / UC-03 / UC-04 · ACTIVE RUNNER WORKBENCH"
        title="Current Delivery &amp; Window Handling"
        subtitle="Manage canteen window sold-out alerts, upload payment receipts, navigate Jiulonghu landmarks, and upload dorm drop-off proofs."
      >
        <template #actions>
          <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-secondary">
            ← Open Order Pool
          </router-link>
        </template>
      </PageHeader>

      <BaseCard v-if="!isRunner">
        <p class="seu-muted">
          Sign in with a verified Delivering Runner account (<code class="mono">GinkgoRunner_07</code>) on the Home page to access the active runner workbench.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Go to Sign In →
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading runner workbench...</p>

      <template v-else>
        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>

        <BaseCard v-if="!activeOrder">
          <template #header>
            <div class="seu-between">
              <div>
                <span class="seu-eyebrow">STANDBY</span>
                <h2 class="card-h2">No Active Delivery Right Now</h2>
              </div>
              <StatusBadge status="OPEN" label="Ready for Pickup" />
            </div>
          </template>
          <p class="seu-muted">
            Visit the Open Order Pool to claim a campus food delivery request on your route.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-primary">
              Browse Open Orders →
            </router-link>
          </template>
        </BaseCard>

        <template v-else>
          <!-- Sold-Out 90s Timer Banner -->
          <CountdownBanner
            v-if="activeOrder.status === 'SOLD_OUT_90S'"
            title="Waiting for Ordering Student Replacement (90s)"
            description="You flagged an item as sold out. Hold at the canteen window until the buyer picks a replacement or the timer expires (you receive ¥1.50 walking fee)."
            :seconds-left="secondsLeft"
            :total-seconds="90"
            :urgent="true"
            tag="SOLD_OUT_90S"
          >
            <template #actions>
              <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
                Simulate 90s Timeout (Demo)
              </button>
            </template>
          </CountdownBanner>

          <!-- 15m Buyer Confirmation Banner -->
          <CountdownBanner
            v-if="activeOrder.status === 'DELIVERED_PENDING_CONFIRMATION'"
            title="Drop-Off Proof Uploaded · Awaiting Buyer Confirmation"
            description="When the ordering student confirms receipt (or after 15 minutes), escrow automatically releases funds to your Campus Card."
            :seconds-left="secondsLeft"
            :total-seconds="900"
            :urgent="false"
            tag="DELIVERED_15M"
          >
            <template #actions>
              <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" :disabled="busy" @click="simulateTimeout">
                Simulate 15m Auto-Release (Demo)
              </button>
            </template>
          </CountdownBanner>

          <div class="seu-grid-2">
            <!-- Left Column: Step-by-Step Runner Workflow -->
            <div class="seu-stack">
              <BaseCard>
                <template #header>
                  <div class="seu-between">
                    <div>
                      <span class="seu-eyebrow">ORDER #{{ activeOrder.orderId }}</span>
                      <h2 class="card-h2">{{ activeOrder.stall.canteenName }} · {{ activeOrder.stall.stallName }}</h2>
                      <p class="seu-muted" style="margin: 0.2rem 0 0">
                        Buyer: <strong class="mono">{{ activeOrder.buyerPseudonym }}</strong> ·
                        Fallback: <strong class="mono">{{ activeOrder.soldOutStrategy }}</strong>
                      </p>
                      <p v-if="activeOrder.deliveryNote" class="seu-muted" style="margin: 0.2rem 0 0; color: var(--brand-primary)">
                        Note: {{ activeOrder.deliveryNote }}
                      </p>
                    </div>
                    <StatusBadge :status="activeOrder.status" />
                  </div>
                </template>

                <!-- Step 1: ACCEPTED — At Canteen Window -->
                <div v-if="activeOrder.status === 'ACCEPTED'" class="seu-stack">
                  <div class="seu-stack-sm">
                    <span class="seu-label">Ordered Items at Window (Flag Sold Out if Missing)</span>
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
                        Mark Sold Out
                      </button>
                    </div>
                  </div>

                  <PhotoUploader
                    v-model="receiptPhotoUrl"
                    kind="receipt"
                    label="Step 1 · Upload Canteen Window Receipt Photo"
                  />

                  <div class="seu-btn-row">
                    <button
                      type="button"
                      class="seu-btn seu-btn-primary"
                      :disabled="busy || !receiptPhotoUrl"
                      @click="confirmPickup"
                    >
                      Confirm Pickup &amp; Start Navigation →
                    </button>
                    <button
                      type="button"
                      class="seu-btn seu-btn-secondary"
                      :disabled="busy"
                      @click="dropOrder"
                    >
                      Drop Order to Pool
                    </button>
                  </div>
                </div>

                <!-- Step 2: PICKED_UP — Dorm Delivery Directions & Drop-Off -->
                <div v-else-if="activeOrder.status === 'PICKED_UP'" class="seu-stack">
                  <div class="seu-subpanel seu-stack-sm">
                    <div class="seu-between">
                      <strong>Delivery Directions</strong>
                      <span class="mono" style="font-size: 0.84rem; color: var(--brand-primary); font-weight: 700">
                        {{ activeOrder.route.distanceMeters }}m · ~{{ activeOrder.route.walkMinutes }} min walk
                      </span>
                    </div>
                    <div class="seu-muted" style="font-size: 0.9rem">
                      {{ activeOrder.stall.canteenName }} → <strong class="mono">{{ activeOrder.dropOffAddress }}</strong>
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
                    label="Step 2 · Upload Dorm Drop-Off Proof Photo"
                  />

                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    :disabled="busy || !dropOffPhotoUrl"
                    @click="uploadDropOff"
                  >
                    Complete Drop-Off &amp; Start 15m Timer →
                  </button>
                </div>

                <!-- Step 3: DELIVERED_PENDING_CONFIRMATION / SOLD_OUT_90S summary -->
                <div v-else class="seu-subpanel seu-stack-sm">
                  <div class="seu-between">
                    <strong>Drop-Off Destination</strong>
                    <span class="mono" style="font-size: 0.84rem; color: var(--brand-primary); font-weight: 700">
                      {{ activeOrder.route.distanceMeters }}m · ~{{ activeOrder.route.walkMinutes }} min
                    </span>
                  </div>
                  <div class="mono" style="font-size: 0.9rem">{{ activeOrder.dropOffAddress }}</div>
                </div>
              </BaseCard>

              <EscrowCard
                :seu-id="authState.user.seuId"
                :food-cost="activeOrder.totalFoodCost"
                :delivery-fee="activeOrder.deliveryFee"
                :escrow-status="activeOrder.escrow?.escrowStatus || 'HELD'"
                :transaction-id="activeOrder.escrow?.transactionId || ''"
                note="Upon buyer confirmation (or 15m auto-release), total escrow reimbursement + your delivery fee settles to your Campus Card."
              />
            </div>

            <!-- Right Column: Live Anonymous Chat -->
            <BaseCard>
              <template #header>
                <div>
                  <span class="seu-eyebrow">PSEUDONYM CHAT</span>
                  <h2 class="card-h2">Coordinate Drop-Off Privately</h2>
                </div>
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

        <!-- Recent Runner History -->
        <BaseCard v-if="recentRuns.length">
          <template #header>
            <div>
              <span class="seu-eyebrow">RUNNER LOG</span>
              <h2 class="card-h2">Recent Deliveries &amp; Compensations</h2>
            </div>
          </template>
          <div class="seu-stack-sm">
            <div v-for="run in recentRuns" :key="run.orderId" class="seu-subpanel seu-between">
              <div>
                <strong class="mono">#{{ run.orderId }}</strong> · {{ run.stallName }}
                <span class="seu-muted" style="margin-left: 0.4rem">{{ run.dropOffAddress }}</span>
              </div>
              <div class="seu-row">
                <StatusBadge :status="run.status" />
                <span class="mono" style="font-weight: 700; color: var(--brand-primary)">
                  {{
                    run.compensationAmount > 0
                      ? `+¥${run.compensationAmount.toFixed(2)} comp`
                      : `+¥${run.deliveryFee.toFixed(2)} fee`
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
