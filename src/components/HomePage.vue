<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from "vue";
import {
  BaseCard,
  CountdownBanner,
  EscrowCard,
  PageHeader,
  StatusBadge,
} from "@/components/ui";

const activeSection = ref("all"); // 'all' | 'ordering' | 'runner' | 'settlement' | 'tokens'
const copiedHex = ref("");

const showOrdering = computed(
  () => activeSection.value === "all" || activeSection.value === "ordering"
);
const showRunner = computed(
  () => activeSection.value === "all" || activeSection.value === "runner"
);
const showSettlement = computed(
  () => activeSection.value === "all" || activeSection.value === "settlement"
);
const showTokens = computed(
  () => activeSection.value === "all" || activeSection.value === "tokens"
);

// ============================================================================
// Role Quick-Launch Cards
// ============================================================================
const roleGuides = [
  {
    eyebrow: "MODULE 1 · ORDERING STUDENT",
    title: "Browse Canteens & Pay with Escrow",
    description:
      "Explore Taoyuan, Meiyuan, and Juyuan canteen stalls, choose your dorm drop-off spot, and set a sold-out backup before locking funds.",
    cta: "Browse Canteens",
    route: { name: "RestaurantList" },
    badge: "SEU_VERIFIED",
  },
  {
    eyebrow: "MODULE 2 · DELIVERING RUNNER",
    title: "Accept Open Campus Routes",
    description:
      "Pick up nearby orders on your walk back to the dorms, handle sold-out items with the 90s timer, and earn guaranteed delivery fees.",
    cta: "Open Order Pool",
    route: { name: "DeliveryAvailableOrder" },
    badge: "ACCEPTED",
  },
  {
    eyebrow: "ESCROW & SETTLEMENT",
    title: "Track Campus Card Balance",
    description:
      "Review held escrow transactions, completed runner payouts, walking compensation, and dispute resolutions in real time.",
    cta: "View Balance",
    route: { name: "Balance" },
    badge: "HELD",
  },
];

// ============================================================================
// Pattern A: Buyer Canteen Checkout & SEU Escrow (UC-01)
// ============================================================================
const cartItems = reactive([
  {
    id: 1,
    name: "Crispy Duck & Rice (烤鸭饭)",
    secondChoice: "Braised Pork Rice",
    price: 15.0,
    qty: 1,
    selected: true,
  },
  {
    id: 2,
    name: "Marinated Lava Egg (溏心卤蛋)",
    secondChoice: "Tofu Puff",
    price: 2.5,
    qty: 1,
    selected: true,
  },
  {
    id: 3,
    name: "Hot Soy Milk (热豆浆)",
    secondChoice: "Iced Lemon Tea",
    price: 3.0,
    qty: 1,
    selected: false,
  },
]);

const dormArea = ref("Taoyuan Cluster");
const buildingRoom = ref("Bldg 5 · Rm 302");
const dropOffPref = ref("shelf");
const soldOutStrategy = ref("second_choice");
const escrowAuthorized = ref(false);
const runnerFee = 3.0;

const foodSubtotal = computed(() =>
  cartItems.reduce((sum, item) => (item.selected ? sum + item.price * item.qty : sum), 0)
);

function adjustQty(item, delta) {
  const next = item.qty + delta;
  if (next <= 0) {
    item.selected = false;
    item.qty = 1;
  } else {
    item.selected = true;
    item.qty = Math.min(5, next);
  }
  escrowAuthorized.value = false;
}

// ============================================================================
// Pattern B: Runner Pool & 90s Sold-Out SystemTimer (UC-02 & UC-03)
// ============================================================================
const runnerAccepted = ref(false);
const soldOutTriggered = ref(false);
const soldOutSeconds = ref(84);
let countdownInterval = null;

function stopCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
}

function startCountdown() {
  stopCountdown();
  countdownInterval = setInterval(() => {
    if (soldOutSeconds.value > 0) {
      soldOutSeconds.value -= 1;
    } else {
      stopCountdown();
    }
  }, 1000);
}

function toggleSoldOutDemo() {
  soldOutTriggered.value = !soldOutTriggered.value;
  if (soldOutTriggered.value) {
    soldOutSeconds.value = 84;
    startCountdown();
  } else {
    stopCountdown();
  }
}

function resetSoldOutTimer() {
  soldOutSeconds.value = 90;
  if (soldOutTriggered.value) {
    startCountdown();
  }
}

// ============================================================================
// Pattern C: Anonymous Chat, Proof of Delivery & Dispute (UC-04, UC-05, UC-06)
// ============================================================================
const deliveryOutcome = ref("DELIVERED_15M"); // 'DELIVERED_15M' | 'COMPLETED' | 'FROZEN_DISPUTE'
const chatInput = ref("");
const chatMessages = ref([
  {
    id: 1,
    sender: "runner",
    alias: "GinkgoRunner_07",
    text: "Picked up your Crispy Duck & Rice from Taoyuan Stall #04. Heading toward Bldg 5 now.",
    time: "12:12",
  },
  {
    id: 2,
    sender: "buyer",
    alias: "PineBuyer_23",
    text: "Thank you! Please leave it on the North Lobby Shelf, Row B.",
    time: "12:13",
  },
  {
    id: 3,
    sender: "runner",
    alias: "GinkgoRunner_07",
    text: "Placed on North Shelf Row B and uploaded drop-off proof photo.",
    time: "12:18",
  },
]);

function sendDemoChat() {
  const trimmed = chatInput.value.trim();
  if (!trimmed) return;
  chatMessages.value.push({
    id: Date.now(),
    sender: "buyer",
    alias: "PineBuyer_23",
    text: trimmed,
    time: "12:19",
  });
  chatInput.value = "";
}

// ============================================================================
// Pattern D: Heritage Style Bible Token & Swatch Reference
// ============================================================================
const heritagePalette = [
  { role: "Ginkgo Paper", token: "--bg-page", hex: "#F9F6F0" },
  { role: "Pure Card", token: "--bg-surface", hex: "#FFFFFF" },
  { role: "Warm Linen", token: "--bg-elevated", hex: "#F3EDE2" },
  { role: "SEU Pine Green", token: "--brand-primary", hex: "#14452F" },
  { role: "Ginkgo Gold", token: "--brand-accent", hex: "#D98A1C" },
  { role: "Pine Ink", token: "--text-primary", hex: "#18221D" },
  { role: "Escrow Sage", token: "--escrow-bg", hex: "#E4F0EA" },
  { role: "Timer Amber", token: "--warning-bg", hex: "#FEF3DC" },
  { role: "Dispute Rose", token: "--danger-bg", hex: "#FCEAEA" },
];

const lifecycleStatuses = [
  { status: "PENDING", note: "Escrow held · Open runner pool" },
  { status: "ACCEPTED", note: "Pseudonym chat active" },
  { status: "PICKED_UP", note: "Canteen receipt uploaded" },
  { status: "SOLD_OUT_90S", note: "90s buyer reply countdown" },
  { status: "DELIVERED_15M", note: "15m receipt confirmation" },
  { status: "COMPLETED", note: "Escrow released to runner" },
  { status: "FROZEN_DISPUTE", note: "Admin arbitration open" },
];

async function copyTokenHex(hex) {
  try {
    await navigator.clipboard.writeText(hex);
  } catch {
    // ignore clipboard restrictions
  }
  copiedHex.value = hex;
  setTimeout(() => {
    if (copiedHex.value === hex) copiedHex.value = "";
  }, 1500);
}

onMounted(() => {
  const root = document.documentElement;
  root.removeAttribute("data-theme");
  root.removeAttribute("data-radius");
  root.removeAttribute("data-density");
  try {
    localStorage.removeItem("seu-style-preview");
  } catch {
    // ignore storage errors
  }
});

onUnmounted(() => {
  stopCountdown();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <!-- Hero & Quick Launch -->
      <PageHeader
        eyebrow="SEU JIULONGHU CAMPUS · PEER-TO-PEER DELIVERY"
        title="Warm, trusted campus meals delivered from canteen to dorm."
        subtitle="Verified with SEU student accounts, protected by campus card escrow, and coordinated through anonymous pseudonyms. Built on the Jiulonghu Heritage design system."
      >
        <template #actions>
          <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-primary seu-btn-lg">
            Order Food
          </router-link>
          <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-secondary seu-btn-lg">
            Deliver Orders
          </router-link>
        </template>
      </PageHeader>

      <!-- Role Quick-Launch Cards -->
      <section class="seu-grid-3" aria-label="Platform workflows">
        <BaseCard v-for="card in roleGuides" :key="card.title">
          <template #header>
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">{{ card.eyebrow }}</span>
              <StatusBadge :status="card.badge" />
            </div>
          </template>

          <div class="seu-stack-sm">
            <h2 class="role-card-title">{{ card.title }}</h2>
            <p class="seu-muted">{{ card.description }}</p>
          </div>

          <template #footer>
            <router-link :to="card.route" class="seu-btn seu-btn-secondary">
              {{ card.cta }} →
            </router-link>
          </template>
        </BaseCard>
      </section>

      <hr class="seu-divider" />

      <!-- Living Style Bible Reference Section -->
      <section class="seu-stack">
        <div class="seu-between">
          <div>
            <span class="seu-eyebrow">STYLE BIBLE &amp; INTERACTIVE REFERENCE</span>
            <h2 class="reference-heading">Jiulonghu Heritage Components in Action</h2>
            <p class="seu-muted">
              Reference templates from <code class="mono">STYLE_BIBLE.md</code> and
              <code class="mono">@/components/ui</code> with generous spacing for text, cards, and buttons.
            </p>
          </div>

          <div class="seu-segmented" role="tablist" aria-label="Filter reference modules">
            <button
              type="button"
              :class="{ active: activeSection === 'all' }"
              @click="activeSection = 'all'"
            >
              All Patterns
            </button>
            <button
              type="button"
              :class="{ active: activeSection === 'ordering' }"
              @click="activeSection = 'ordering'"
            >
              Ordering (UC-01)
            </button>
            <button
              type="button"
              :class="{ active: activeSection === 'runner' }"
              @click="activeSection = 'runner'"
            >
              Runner (UC-02/03)
            </button>
            <button
              type="button"
              :class="{ active: activeSection === 'settlement' }"
              @click="activeSection = 'settlement'"
            >
              Proof &amp; Dispute
            </button>
            <button
              type="button"
              :class="{ active: activeSection === 'tokens' }"
              @click="activeSection = 'tokens'"
            >
              UI Kit &amp; Tokens
            </button>
          </div>
        </div>

        <div class="seu-grid-2">
          <!-- Pattern A: Ordering & Escrow -->
          <BaseCard v-if="showOrdering">
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">UC-01 · ORDERING &amp; ESCROW</span>
                  <h3 class="card-heading">Taoyuan Canteen · Stall #04</h3>
                  <p class="seu-muted">Crispy Chicken &amp; Roasted Rice · Verified Stall</p>
                </div>
                <div class="seu-row">
                  <StatusBadge status="OPEN" label="Open" />
                  <StatusBadge status="ETA 14m" tone="escrow" />
                </div>
              </div>
            </template>

            <div class="seu-stack-sm">
              <div
                v-for="item in cartItems"
                :key="item.id"
                class="cart-row"
                :class="{ 'is-unchecked': !item.selected }"
              >
                <label class="cart-check">
                  <input v-model="item.selected" type="checkbox" @change="escrowAuthorized = false" />
                  <div>
                    <div class="cart-item-title">{{ item.name }}</div>
                    <div class="cart-item-backup">2nd choice: {{ item.secondChoice }}</div>
                  </div>
                </label>

                <div class="seu-row">
                  <span class="mono price-tag">¥{{ item.price.toFixed(2) }}</span>
                  <div class="qty-box">
                    <button
                      type="button"
                      class="qty-btn"
                      aria-label="Decrease quantity"
                      @click="adjustQty(item, -1)"
                    >
                      −
                    </button>
                    <span class="mono qty-val">{{ item.qty }}</span>
                    <button
                      type="button"
                      class="qty-btn"
                      aria-label="Increase quantity"
                      @click="adjustQty(item, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="seu-grid-2-tight">
              <label class="seu-field">
                <span class="seu-label">Dorm Area (CampusLocation)</span>
                <select v-model="dormArea" class="seu-select">
                  <option>Taoyuan Cluster</option>
                  <option>Meiyuan Cluster</option>
                  <option>Juyuan Cluster</option>
                </select>
              </label>

              <label class="seu-field">
                <span class="seu-label">Building &amp; Room</span>
                <input v-model="buildingRoom" class="seu-input" type="text" />
              </label>
            </div>

            <div class="seu-stack-sm">
              <span class="seu-label">Drop-Off Preference</span>
              <div class="seu-segmented is-full">
                <button
                  type="button"
                  :class="{ active: dropOffPref === 'shelf' }"
                  @click="dropOffPref = 'shelf'"
                >
                  Lobby Shelf (宿管架)
                </button>
                <button
                  type="button"
                  :class="{ active: dropOffPref === 'door' }"
                  @click="dropOffPref = 'door'"
                >
                  Room Door (寝室门)
                </button>
              </div>
            </div>

            <div class="seu-stack-sm">
              <span class="seu-label">Sold-Out Strategy (ISoldOutStrategy)</span>
              <div class="seu-btn-row">
                <button
                  type="button"
                  class="seu-btn seu-btn-sm"
                  :class="soldOutStrategy === 'second_choice' ? 'seu-btn-primary' : 'seu-btn-secondary'"
                  @click="soldOutStrategy = 'second_choice'"
                >
                  2nd Choice Auto-Swap
                </button>
                <button
                  type="button"
                  class="seu-btn seu-btn-sm"
                  :class="soldOutStrategy === 'prompt_90s' ? 'seu-btn-primary' : 'seu-btn-secondary'"
                  @click="soldOutStrategy = 'prompt_90s'"
                >
                  90s Live Prompt
                </button>
                <button
                  type="button"
                  class="seu-btn seu-btn-sm"
                  :class="soldOutStrategy === 'auto_cancel' ? 'seu-btn-primary' : 'seu-btn-secondary'"
                  @click="soldOutStrategy = 'auto_cancel'"
                >
                  Auto-Cancel
                </button>
              </div>
            </div>

            <EscrowCard
              seu-id="21324XXXX"
              :food-cost="foodSubtotal"
              :delivery-fee="runnerFee"
              :escrow-status="escrowAuthorized ? 'HELD' : 'PENDING'"
              :transaction-id="escrowAuthorized ? '#TX-9042' : ''"
              :note="
                escrowAuthorized
                  ? 'Funds locked in SEU Campus Card escrow. Free cancellation remains available until a runner accepts.'
                  : 'Authorize escrow hold to publish this order to the Jiulonghu runner pool.'
              "
            >
              <template #actions>
                <button
                  type="button"
                  class="seu-btn"
                  :class="escrowAuthorized ? 'seu-btn-secondary' : 'seu-btn-primary'"
                  :disabled="foodSubtotal <= 0"
                  @click="escrowAuthorized = !escrowAuthorized"
                >
                  {{
                    escrowAuthorized
                      ? "Cancel Free &amp; Refund"
                      : `Authorize Escrow ¥${(foodSubtotal + (foodSubtotal > 0 ? runnerFee : 0)).toFixed(2)}`
                  }}
                </button>
              </template>
            </EscrowCard>
          </BaseCard>

          <!-- Pattern B: Runner Pool & 90s Sold-Out Timer -->
          <BaseCard v-if="showRunner">
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">UC-02 &amp; UC-03 · RUNNER POOL &amp; SOLD-OUT</span>
                  <h3 class="card-heading">Meiyuan Canteen #2 → Juyuan Bldg 8</h3>
                  <p class="seu-muted">Drop-off: Lobby Shelf · Buyer: PineBuyer_23</p>
                </div>
                <span class="payout-pill mono">+¥3.50</span>
              </div>
            </template>

            <div class="seu-subpanel seu-between">
              <StatusBadge status="AMAP CAMPUS ROUTE" tone="brand" />
              <span class="mono route-meta">580m · ~7 min walk · Via Library East Path</span>
            </div>

            <div class="seu-stack-sm">
              <div class="runner-item-line">
                <span>1× Mala Xiangguo (Beef &amp; Lotus Root)</span>
                <StatusBadge status="2nd: Chicken Pot" tone="escrow" />
              </div>
              <div class="runner-item-line">
                <span>1× Osmanthus Plum Juice</span>
                <StatusBadge status="PROMPT_90S" label="Fallback: 90s Prompt" />
              </div>
            </div>

            <div class="seu-btn-row">
              <button
                type="button"
                class="seu-btn"
                :class="runnerAccepted ? 'seu-btn-success' : 'seu-btn-primary'"
                @click="runnerAccepted = !runnerAccepted"
              >
                {{ runnerAccepted ? "Order Accepted · Active Run" : "Accept Order (+¥3.50)" }}
              </button>
              <button
                type="button"
                class="seu-btn"
                :class="soldOutTriggered ? 'seu-btn-danger' : 'seu-btn-secondary'"
                @click="toggleSoldOutDemo"
              >
                {{ soldOutTriggered ? "Clear Sold-Out Alert" : "Trigger Sold-Out at Window" }}
              </button>
            </div>

            <CountdownBanner
              :title="
                soldOutTriggered
                  ? 'Osmanthus Plum Juice Sold Out — Waiting for Buyer Reply'
                  : 'Sold-Out Safety Protocol Ready'
              "
              description="If no 2nd choice was pre-approved and the 90s SystemTimer expires, the order auto-cancels, the buyer is refunded, and the runner receives ¥1.50 walking compensation."
              :seconds-left="soldOutTriggered ? soldOutSeconds : 90"
              :total-seconds="90"
              :urgent="soldOutTriggered"
              :tag="soldOutTriggered ? 'SOLD_OUT_90S' : 'TIMER STANDBY'"
            >
              <template v-if="soldOutTriggered" #actions>
                <button type="button" class="seu-btn seu-btn-secondary seu-btn-sm" @click="resetSoldOutTimer">
                  Reset 90s Timer
                </button>
              </template>
            </CountdownBanner>
          </BaseCard>
        </div>

        <!-- Pattern C: Anonymous Chat, Proof of Delivery & 15m / Dispute -->
        <BaseCard v-if="showSettlement">
          <template #header>
            <div class="seu-between">
              <div>
                <span class="seu-eyebrow">UC-04 · UC-05 · UC-06 · DELIVERY PROOF &amp; DISPUTE</span>
                <h3 class="card-heading">Order #SEU-8841 · Drop-Off &amp; Settlement</h3>
                <p class="seu-muted">
                  Anonymous Pseudonym Session: <strong class="mono">GinkgoRunner_07</strong> ↔
                  <strong class="mono">PineBuyer_23</strong> (Phone &amp; WeChat masked)
                </p>
              </div>
              <StatusBadge :status="deliveryOutcome" />
            </div>
          </template>

          <div class="seu-grid-2">
            <!-- Anonymous Chat Column -->
            <div class="chat-panel">
              <div class="chat-header">
                <span class="live-dot" aria-hidden="true"></span>
                <span>Anonymous Order Chat (Auto-closes on settlement)</span>
              </div>

              <div class="chat-thread">
                <div
                  v-for="msg in chatMessages"
                  :key="msg.id"
                  class="chat-bubble"
                  :class="msg.sender === 'buyer' ? 'is-buyer' : 'is-runner'"
                >
                  <div class="chat-meta">
                    <span class="mono">{{ msg.alias }}</span>
                    <span>{{ msg.time }}</span>
                  </div>
                  <p>{{ msg.text }}</p>
                </div>
              </div>

              <form class="chat-compose" @submit.prevent="sendDemoChat">
                <input
                  v-model="chatInput"
                  class="seu-input"
                  type="text"
                  placeholder="Write an anonymous message..."
                />
                <button type="submit" class="seu-btn seu-btn-primary">Send</button>
              </form>
            </div>

            <!-- Proof Photo & 15m / Dispute Controls -->
            <div class="seu-stack">
              <div class="proof-frame">
                <svg viewBox="0 0 360 135" class="proof-svg" role="img" aria-label="Dorm shelf drop-off photo preview">
                  <rect width="360" height="135" fill="#F3EDE2" />
                  <rect x="32" y="28" width="296" height="12" rx="4" fill="#DFD7C7" />
                  <rect x="32" y="92" width="296" height="12" rx="4" fill="#DFD7C7" />
                  <rect x="128" y="42" width="104" height="48" rx="8" fill="#14452F" />
                  <rect x="148" y="32" width="64" height="12" rx="4" fill="#D98A1C" />
                  <text
                    x="180"
                    y="71"
                    text-anchor="middle"
                    fill="#FFFFFF"
                    font-size="12"
                    font-family="monospace"
                    font-weight="700"
                  >
                    SEU #8841
                  </text>
                </svg>
                <div class="proof-watermark mono">
                  <span>DROP-OFF PROOF · TAOYUAN BLDG 5 SHELF</span>
                  <span>12:18:04 CST</span>
                </div>
              </div>

              <div class="seu-subpanel seu-stack">
                <p class="seu-muted" style="margin: 0">
                  <template v-if="deliveryOutcome === 'DELIVERED_15M'">
                    Verify your meal at <strong>Taoyuan Bldg 5 North Shelf</strong>. Confirm receipt to release
                    <strong class="mono">¥20.50</strong> from escrow, or report missing/damaged items within 15 minutes.
                  </template>
                  <template v-else-if="deliveryOutcome === 'COMPLETED'">
                    Receipt confirmed! Escrow released <strong class="mono">¥17.50</strong> (canteen) +
                    <strong class="mono">¥3.00</strong> (runner payout) and closed the anonymous chat.
                  </template>
                  <template v-else>
                    Escrow is <strong>FROZEN</strong>. Platform Admin reviews the canteen receipt, drop-off photo, buyer
                    evidence photo, and chat logs to arbitrate (UC-06).
                  </template>
                </p>

                <div class="seu-btn-row">
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    @click="deliveryOutcome = 'COMPLETED'"
                  >
                    Confirm Receipt (Release ¥20.50)
                  </button>
                  <button
                    type="button"
                    class="seu-btn seu-btn-danger"
                    @click="deliveryOutcome = 'FROZEN_DISPUTE'"
                  >
                    Report Problem (Freeze Escrow)
                  </button>
                  <button
                    v-if="deliveryOutcome !== 'DELIVERED_15M'"
                    type="button"
                    class="seu-btn seu-btn-ghost"
                    @click="deliveryOutcome = 'DELIVERED_15M'"
                  >
                    Reset 15m Window
                  </button>
                </div>
              </div>
            </div>
          </div>
        </BaseCard>

        <!-- Pattern D: UI Kit & Token Palette -->
        <BaseCard v-if="showTokens">
          <template #header>
            <div>
              <span class="seu-eyebrow">DESIGN SYSTEM TOKENS &amp; PRIMITIVES</span>
              <h3 class="card-heading">Palette, Typography, Buttons &amp; Lifecycle Badges</h3>
              <p class="seu-muted">
                All components use tokens from <code class="mono">src/styles/tokens.css</code> and global helpers from
                <code class="mono">src/styles/components.css</code>.
              </p>
            </div>
          </template>

          <div class="swatch-grid">
            <button
              v-for="swatch in heritagePalette"
              :key="swatch.token"
              type="button"
              class="swatch-card"
              @click="copyTokenHex(swatch.hex)"
            >
              <span class="swatch-color" :style="{ backgroundColor: swatch.hex }"></span>
              <div class="swatch-info">
                <strong>{{ swatch.role }}</strong>
                <code class="mono">{{ swatch.token }}</code>
                <span class="mono">{{ copiedHex === swatch.hex ? "Copied!" : swatch.hex }}</span>
              </div>
            </button>
          </div>

          <hr class="seu-divider" />

          <div class="seu-grid-3">
            <div class="seu-subpanel seu-stack-sm">
              <span class="seu-eyebrow" style="margin-bottom: 0">TYPOGRAPHY SCALE</span>
              <div class="spec-h1">Fraunces Display</div>
              <div class="spec-h2">Section Heading</div>
              <p class="seu-muted">
                Plus Jakarta Sans body copy set at <code class="mono">16px / 1.65</code> line-height so dorm locations,
                menus, and escrow notes read effortlessly.
              </p>
              <div class="mono" style="font-size: 0.85rem; color: var(--brand-primary); font-weight: 700">
                JetBrains Mono · ¥20.50 · 01:30 · #SEU-8841
              </div>
            </div>

            <div class="seu-subpanel seu-stack">
              <span class="seu-eyebrow" style="margin-bottom: 0">AIRY BUTTON SYSTEM (46PX MIN)</span>
              <div class="seu-btn-row">
                <button type="button" class="seu-btn seu-btn-primary">Primary</button>
                <button type="button" class="seu-btn seu-btn-accent">Accent</button>
                <button type="button" class="seu-btn seu-btn-secondary">Secondary</button>
                <button type="button" class="seu-btn seu-btn-success">Confirmed</button>
                <button type="button" class="seu-btn seu-btn-danger">Freeze</button>
                <button type="button" class="seu-btn seu-btn-ghost">Ghost</button>
              </div>
            </div>

            <div class="seu-subpanel seu-stack-sm">
              <span class="seu-eyebrow" style="margin-bottom: 0">ORDER LIFECYCLE BADGES</span>
              <div v-for="item in lifecycleStatuses" :key="item.status" class="seu-between">
                <StatusBadge :status="item.status" />
                <span class="seu-muted" style="font-size: 0.82rem">{{ item.note }}</span>
              </div>
            </div>
          </div>
        </BaseCard>
      </section>
    </div>
  </div>
</template>

<style scoped>
.role-card-title {
  font-size: 1.24rem;
  line-height: var(--leading-snug);
  margin: 0;
}

.reference-heading {
  font-size: 1.5rem;
  margin: 0 0 0.25rem;
}

.card-heading {
  font-size: 1.25rem;
  margin: 0.15rem 0 0.2rem;
}

.seu-grid-2-tight {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.1rem;
}

/* Cart Rows */
.cart-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.1rem;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  transition: opacity 0.15s ease;
}

.cart-row.is-unchecked {
  opacity: 0.56;
}

.cart-check {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  cursor: pointer;
}

.cart-check input {
  margin-top: 0.28rem;
  width: 17px;
  height: 17px;
  accent-color: var(--brand-primary);
}

.cart-item-title {
  font-weight: 600;
  font-size: 0.96rem;
}

.cart-item-backup {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-top: 0.15rem;
}

.price-tag {
  font-size: 0.92rem;
  font-weight: 700;
}

.qty-box {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  overflow: hidden;
}

.qty-btn {
  cursor: pointer;
  border: none;
  background: transparent;
  color: var(--text-primary);
  padding: 0.42rem 0.72rem;
  font-size: 0.95rem;
  font-weight: 700;
}

.qty-btn:hover {
  background: var(--bg-subtle);
}

.qty-val {
  padding: 0 0.55rem;
  font-size: 0.88rem;
  font-weight: 600;
}

/* Runner */
.payout-pill {
  background: var(--brand-accent);
  color: var(--brand-accent-fg);
  padding: 0.5rem 0.95rem;
  border-radius: var(--radius-md);
  font-size: 1.12rem;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.route-meta {
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.runner-item-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.85rem 1.1rem;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  font-size: 0.94rem;
  font-weight: 500;
}

/* Chat & Proof */
.chat-panel {
  display: flex;
  flex-direction: column;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.85rem 1.15rem;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-surface);
  font-size: 0.86rem;
  font-weight: 600;
}

.live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--success-fg);
}

.chat-thread {
  padding: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  max-height: 270px;
  overflow-y: auto;
}

.chat-bubble {
  max-width: 85%;
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-surface);
}

.chat-bubble.is-buyer {
  align-self: flex-end;
  background: var(--brand-soft);
  border-color: var(--escrow-border);
}

.chat-meta {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.72rem;
  color: var(--text-muted);
  margin-bottom: 0.3rem;
}

.chat-bubble p {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.5;
}

.chat-compose {
  display: flex;
  gap: 0.75rem;
  padding: 0.85rem;
  border-top: 1px solid var(--border-color);
  background: var(--bg-surface);
}

.proof-frame {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--bg-elevated);
}

.proof-svg {
  display: block;
  width: 100%;
  height: 128px;
}

.proof-watermark {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 1rem;
  background: var(--bg-surface);
  border-top: 1px solid var(--border-color);
  font-size: 0.74rem;
  color: var(--text-secondary);
}

/* Swatches & Typography Specimen */
.swatch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 0.9rem;
}

.swatch-card {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  text-align: left;
  transition: border-color 0.15s ease, transform 0.12s ease;
}

.swatch-card:hover {
  border-color: var(--brand-primary);
  transform: translateY(-1px);
}

.swatch-color {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(24, 34, 29, 0.16);
  flex-shrink: 0;
}

.swatch-info {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.swatch-info strong {
  font-size: 0.86rem;
  color: var(--text-primary);
}

.swatch-info code,
.swatch-info span {
  font-size: 0.74rem;
  color: var(--text-secondary);
}

.spec-h1 {
  font-family: var(--font-display);
  font-size: 1.55rem;
  font-weight: 700;
}

.spec-h2 {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 700;
}

@media (max-width: 720px) {
  .seu-grid-2-tight {
    grid-template-columns: 1fr;
  }
}
</style>
