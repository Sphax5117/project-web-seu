<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { BaseCard, EscrowCard, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { authState, loginUser, pushToast, setLatestOrderId } from "@/stores/auth";

const route = useRoute();
const router = useRouter();

const allStalls = ref([]);
const stall = ref(null);
const menuItems = ref([]);
const quantities = reactive({});
const categoryFilter = ref("All");
const loading = ref(true);
const submitting = ref(false);
const errorMsg = ref("");

const dormCluster = ref("Taoyuan Cluster");
const buildingNumber = ref(5);
const roomNumber = ref(302);
const dropOffPreference = ref(authState.user?.defaultDropOffPref || "Lobby Shelf");
const deliveryNote = ref("");
const soldOutStrategy = ref("PROMPT_90S"); // 'PROMPT_90S' | 'AUTO_CANCEL'

const DELIVERY_FEE = 3.0;
const CATEGORIES = ["Mains", "Sides", "Drinks"];

const categoryCounts = computed(() => {
  const counts = { All: menuItems.value.length, Mains: 0, Sides: 0, Drinks: 0 };
  for (const item of menuItems.value) {
    if (counts[item.category] !== undefined) counts[item.category] += 1;
  }
  return counts;
});

const groupedMenu = computed(() => {
  const visibleCats =
    categoryFilter.value === "All"
      ? CATEGORIES.filter((c) => menuItems.value.some((i) => i.category === c))
      : [categoryFilter.value];

  return visibleCats
    .map((cat) => ({
      category: cat,
      label:
        cat === "Mains"
          ? "Signature Mains"
          : cat === "Sides"
            ? "Sides & Add-Ons"
            : "Drinks & Soups",
      items: menuItems.value.filter((i) => i.category === cat),
    }))
    .filter((g) => g.items.length > 0);
});

const selectedCartItems = computed(() =>
  menuItems.value
    .filter((item) => (quantities[item.itemId] || 0) > 0)
    .map((item) => ({
      itemId: item.itemId,
      name: item.name,
      price: item.price,
      quantity: quantities[item.itemId],
    }))
);

const totalItemCount = computed(() =>
  selectedCartItems.value.reduce((sum, i) => sum + i.quantity, 0)
);

const foodSubtotal = computed(() =>
  Number(
    selectedCartItems.value
      .reduce((sum, item) => sum + item.price * item.quantity, 0)
      .toFixed(2)
  )
);

const totalEscrow = computed(() =>
  foodSubtotal.value > 0 ? Number((foodSubtotal.value + DELIVERY_FEE).toFixed(2)) : 0
);

function changeQty(itemId, delta) {
  const next = (quantities[itemId] || 0) + delta;
  quantities[itemId] = Math.max(0, Math.min(8, next));
}

function clearCart() {
  Object.keys(quantities).forEach((k) => {
    quantities[k] = 0;
  });
}

async function loadStallMenu(id) {
  loading.value = true;
  errorMsg.value = "";
  try {
    const [menuData, listData] = await Promise.all([
      apiRequest(`/stalls/${id}`),
      allStalls.value.length ? Promise.resolve({ stalls: allStalls.value }) : apiRequest("/canteens"),
    ]);
    stall.value = menuData.stall;
    menuItems.value = menuData.items || [];
    allStalls.value = listData.stalls || [];
    Object.keys(quantities).forEach((k) => delete quantities[k]);
    categoryFilter.value = "All";
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function quickBuyerSignIn() {
  errorMsg.value = "";
  try {
    await loginUser("213240101", "seu2026");
  } catch (err) {
    errorMsg.value = err.message;
  }
}

async function placeOrder() {
  errorMsg.value = "";
  if (!authState.user || authState.user.role !== "ORDERING_STUDENT") {
    errorMsg.value = "Sign in as an Ordering Student (click Quick Sign-In below) to place an order.";
    return;
  }
  if (!selectedCartItems.value.length) {
    errorMsg.value = "Add at least one dish to your Order Bag first.";
    return;
  }

  submitting.value = true;
  try {
    const data = await apiRequest("/orders", {
      method: "POST",
      body: JSON.stringify({
        stallId: stall.value.stallId,
        items: selectedCartItems.value.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
        location: {
          dormCluster: dormCluster.value,
          buildingNumber: Number(buildingNumber.value),
          roomNumber: Number(roomNumber.value),
        },
        dropOffPreference: dropOffPreference.value,
        deliveryNote: deliveryNote.value,
        soldOutStrategy: soldOutStrategy.value,
      }),
    });
    authState.user.balance = Number(data.newBalance);
    setLatestOrderId(data.order.orderId);
    pushToast("Order Placed", `Order #${data.order.orderId} posted to the Jiulonghu runner pool.`, "escrow");
    router.push({ name: "ClientOrderItem", params: { id: data.order.orderId } });
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    submitting.value = false;
  }
}

onMounted(() => loadStallMenu(route.params.id || 1));
watch(
  () => route.params.id,
  (nextId) => {
    if (nextId) loadStallMenu(nextId);
  }
);
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <!-- Quick Stall Switcher Strip -->
      <div v-if="allStalls.length" class="stall-switcher">
        <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-ghost seu-btn-sm">
          ← All Canteens
        </router-link>
        <div class="switcher-pills">
          <router-link
            v-for="s in allStalls"
            :key="s.stallId"
            :to="{ name: 'RestaurantMenu', params: { id: s.stallId } }"
            class="switch-pill"
            :class="{ active: stall && s.stallId === stall.stallId }"
          >
            {{ s.stallName.replace(/^Stall #\d+ · /, "") }}
          </router-link>
        </div>
      </div>

      <p v-if="loading" class="seu-muted">Loading canteen menu...</p>

      <template v-else-if="stall">
        <!-- Stall Hero Banner -->
        <section class="stall-hero">
          <img :src="stall.imageUrl" :alt="stall.stallName" class="stall-hero-art" />
          <div class="stall-hero-info">
            <div class="seu-row" style="gap: 0.6rem">
              <span class="seu-eyebrow" style="margin-bottom: 0">{{ stall.canteenName }}</span>
              <StatusBadge :status="stall.isOpen ? 'OPEN' : 'SOLD_OUT'" :label="stall.isOpen ? 'Open Now' : 'Closed'" />
            </div>
            <h1 class="stall-hero-title">{{ stall.stallName }}</h1>
            <p class="seu-muted" style="margin: 0">
              {{ stall.cuisineTag }} · {{ stall.canteenLocation }}
            </p>
            <div class="hero-meta-row mono">
              <span class="meta-badge">★ {{ stall.rating.toFixed(2) }} ({{ stall.monthlyOrders }}+ orders)</span>
              <span>Prep ~{{ stall.avgWaitingTime }}m</span>
              <span>Hours {{ stall.openHours }}</span>
              <span>Delivery ¥{{ DELIVERY_FEE.toFixed(2) }}</span>
            </div>
          </div>
        </section>

        <!-- Two-Column Real Delivery Layout: Menu Left | Sticky Order Bag Right -->
        <div class="menu-layout">
          <!-- Left: Categorized Menu -->
          <div class="seu-stack">
            <div class="seu-between">
              <div class="seu-segmented" role="tablist" aria-label="Filter menu by category">
                <button
                  v-for="cat in ['All', ...CATEGORIES]"
                  :key="cat"
                  type="button"
                  :class="{ active: categoryFilter === cat }"
                  @click="categoryFilter = cat"
                >
                  {{ cat }} ({{ categoryCounts[cat] }})
                </button>
              </div>
            </div>

            <div v-for="group in groupedMenu" :key="group.category" class="seu-stack-sm">
              <h2 class="category-heading">{{ group.label }}</h2>

              <div class="dish-grid">
                <div
                  v-for="item in group.items"
                  :key="item.itemId"
                  class="dish-card"
                  :class="{ 'is-in-bag': (quantities[item.itemId] || 0) > 0 }"
                >
                  <img :src="item.imageUrl" :alt="item.name" class="dish-thumb" />

                  <div class="dish-info">
                    <div class="seu-row" style="gap: 0.45rem">
                      <strong class="dish-name">{{ item.name }}</strong>
                      <StatusBadge
                        v-if="item.badge"
                        :status="item.badge"
                        :tone="item.badge === 'Spicy' ? 'danger' : item.badge === 'Bestseller' ? 'warning' : 'escrow'"
                      />
                    </div>
                    <p class="dish-desc">{{ item.description }}</p>

                    <div class="dish-bottom">
                      <span class="mono dish-price">¥{{ item.price.toFixed(2) }}</span>

                      <button
                        v-if="(quantities[item.itemId] || 0) === 0"
                        type="button"
                        class="seu-btn seu-btn-secondary seu-btn-sm"
                        @click="changeQty(item.itemId, 1)"
                      >
                        + Add
                      </button>
                      <div v-else class="qty-box">
                        <button
                          type="button"
                          class="qty-btn"
                          aria-label="Decrease quantity"
                          @click="changeQty(item.itemId, -1)"
                        >
                          −
                        </button>
                        <span class="mono qty-val">{{ quantities[item.itemId] }}</span>
                        <button
                          type="button"
                          class="qty-btn"
                          aria-label="Increase quantity"
                          @click="changeQty(item.itemId, 1)"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Sticky Order Bag & Escrow Checkout -->
          <aside class="bag-sticky">
            <BaseCard>
              <template #header>
                <div class="seu-between">
                  <div>
                    <span class="seu-eyebrow">YOUR ORDER BAG</span>
                    <h2 class="bag-title">
                      {{ totalItemCount > 0 ? `${totalItemCount} Item(s) Selected` : "Bag is Empty" }}
                    </h2>
                  </div>
                  <button
                    v-if="totalItemCount > 0"
                    type="button"
                    class="seu-btn seu-btn-ghost seu-btn-sm"
                    @click="clearCart"
                  >
                    Clear
                  </button>
                </div>
              </template>

              <!-- Selected Bag Items -->
              <div v-if="!selectedCartItems.length" class="empty-bag">
                <p class="seu-muted" style="margin: 0">
                  Tap <strong>+ Add</strong> on any dish from {{ stall.stallName }} to build your campus delivery order.
                </p>
              </div>
              <div v-else class="seu-stack-sm">
                <div v-for="ci in selectedCartItems" :key="ci.itemId" class="bag-item">
                  <div class="bag-item-name">
                    <span class="mono">{{ ci.quantity }}×</span> {{ ci.name }}
                  </div>
                  <div class="seu-row" style="gap: 0.5rem; flex-shrink: 0">
                    <span class="mono">¥{{ (ci.price * ci.quantity).toFixed(2) }}</span>
                    <button
                      type="button"
                      class="qty-mini"
                      aria-label="Remove one"
                      @click="changeQty(ci.itemId, -1)"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      class="qty-mini"
                      aria-label="Add one"
                      @click="changeQty(ci.itemId, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <hr class="seu-divider" />

              <!-- Dorm Location & Delivery Note -->
              <div class="seu-grid-2-tight">
                <label class="seu-field">
                  <span class="seu-label">Dorm Cluster</span>
                  <select v-model="dormCluster" class="seu-select">
                    <option>Taoyuan Cluster</option>
                    <option>Meiyuan Cluster</option>
                    <option>Juyuan Cluster</option>
                  </select>
                </label>

                <div class="seu-grid-2-tight">
                  <label class="seu-field">
                    <span class="seu-label">Bldg #</span>
                    <input v-model.number="buildingNumber" class="seu-input mono" type="number" min="1" max="30" />
                  </label>
                  <label class="seu-field">
                    <span class="seu-label">Room #</span>
                    <input v-model.number="roomNumber" class="seu-input mono" type="number" min="101" max="999" />
                  </label>
                </div>
              </div>

              <div class="seu-stack-sm">
                <span class="seu-label">Drop-Off Spot</span>
                <div class="seu-segmented is-full">
                  <button
                    type="button"
                    :class="{ active: dropOffPreference === 'Lobby Shelf' }"
                    @click="dropOffPreference = 'Lobby Shelf'"
                  >
                    Lobby Shelf
                  </button>
                  <button
                    type="button"
                    :class="{ active: dropOffPreference === 'Room Door' }"
                    @click="dropOffPreference = 'Room Door'"
                  >
                    Room Door
                  </button>
                </div>
              </div>

              <label class="seu-field">
                <span class="seu-label">Note for Canteen / Runner (Optional)</span>
                <input
                  v-model="deliveryNote"
                  class="seu-input"
                  type="text"
                  placeholder="e.g. No cilantro, leave on Row B..."
                />
              </label>

              <div class="seu-stack-sm">
                <span class="seu-label">If Item Sells Out at Window</span>
                <div class="seu-segmented is-full">
                  <button
                    type="button"
                    :class="{ active: soldOutStrategy === 'PROMPT_90S' }"
                    @click="soldOutStrategy = 'PROMPT_90S'"
                  >
                    90s Live Prompt
                  </button>
                  <button
                    type="button"
                    :class="{ active: soldOutStrategy === 'AUTO_CANCEL' }"
                    @click="soldOutStrategy = 'AUTO_CANCEL'"
                  >
                    Auto-Cancel (¥1.50 fee)
                  </button>
                </div>
              </div>

              <!-- Quick Sign-In Helper if Guest or Runner -->
              <div
                v-if="!authState.user || authState.user.role !== 'ORDERING_STUDENT'"
                class="seu-subpanel seu-between"
              >
                <span class="seu-muted" style="font-size: 0.84rem">
                  Sign in as an Ordering Student to pay via Campus Card escrow.
                </span>
                <button type="button" class="seu-btn seu-btn-secondary seu-btn-sm" @click="quickBuyerSignIn">
                  Use PineBuyer_23
                </button>
              </div>

              <EscrowCard
                :seu-id="authState.user?.seuId || 'Sign in required'"
                :food-cost="foodSubtotal"
                :delivery-fee="DELIVERY_FEE"
                escrow-status="PENDING"
                :note="
                  authState.user
                    ? `Campus Card balance: ¥${Number(authState.user.balance).toFixed(2)}. Free cancel until runner accepts.`
                    : 'Funds stay in SEU escrow until you confirm delivery.'
                "
              >
                <template #actions>
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    style="width: 100%"
                    :disabled="submitting || foodSubtotal <= 0"
                    @click="placeOrder"
                  >
                    {{
                      submitting
                        ? "Authorizing Escrow..."
                        : foodSubtotal > 0
                          ? `Place Order · Hold ¥${totalEscrow.toFixed(2)}`
                          : "Add Dishes to Place Order"
                    }}
                  </button>
                </template>
              </EscrowCard>

              <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
            </BaseCard>
          </aside>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.stall-switcher {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.switcher-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.switch-pill {
  text-decoration: none;
  padding: 0.4rem 0.85rem;
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.82rem;
  font-weight: 600;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.switch-pill:hover {
  border-color: var(--brand-primary);
  color: var(--text-primary);
}

.switch-pill.active {
  background: var(--brand-primary);
  color: var(--brand-primary-fg);
  border-color: var(--brand-primary);
}

.stall-hero {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.5rem;
  box-shadow: var(--shadow-card);
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 1.5rem;
  align-items: center;
}

.stall-hero-art {
  width: 100%;
  height: 145px;
  object-fit: cover;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
}

.stall-hero-title {
  font-size: clamp(1.5rem, 2.3vw, 2rem);
  margin: 0.25rem 0;
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  margin-top: 0.75rem;
  font-size: 0.82rem;
  color: var(--text-secondary);
}

.meta-badge {
  background: var(--warning-bg);
  color: var(--warning-fg);
  border: 1px solid var(--warning-border);
  border-radius: var(--radius-pill);
  padding: 0.2rem 0.65rem;
  font-weight: 700;
}

.menu-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(330px, 1fr);
  gap: 1.75rem;
  align-items: start;
}

.category-heading {
  font-size: 1.25rem;
  margin: 0.35rem 0 0;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid var(--border-color);
}

.dish-grid {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.dish-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem;
  box-shadow: var(--shadow-sm);
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 1.1rem;
  align-items: center;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dish-card.is-in-bag {
  border-color: var(--brand-primary);
  background: var(--escrow-bg);
}

.dish-thumb {
  width: 120px;
  height: 90px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
}

.dish-info {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.dish-name {
  font-size: 1rem;
  color: var(--text-primary);
}

.dish-desc {
  margin: 0;
  font-size: 0.86rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.dish-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.25rem;
}

.dish-price {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--brand-primary);
}

.qty-box {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  padding: 0.2rem 0.35rem;
}

.qty-btn {
  cursor: pointer;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: var(--bg-elevated);
  color: var(--text-primary);
  font-weight: 700;
}

.qty-val {
  min-width: 1.2rem;
  text-align: center;
  font-weight: 700;
}

.bag-sticky {
  position: sticky;
  top: 5.5rem;
}

.bag-title {
  font-size: 1.2rem;
  margin: 0;
}

.empty-bag {
  padding: 1rem;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px dashed var(--border-strong);
  text-align: center;
}

.bag-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0.7rem;
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
  font-size: 0.88rem;
}

.bag-item-name {
  font-weight: 600;
  color: var(--text-primary);
}

.qty-mini {
  cursor: pointer;
  width: 24px;
  height: 24px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--bg-surface);
  color: var(--text-primary);
  font-weight: 700;
  line-height: 1;
}

.seu-grid-2-tight {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-weight: 600;
  font-size: 0.9rem;
}

@media (max-width: 960px) {
  .menu-layout {
    grid-template-columns: 1fr;
  }
  .bag-sticky {
    position: static;
  }
}

@media (max-width: 640px) {
  .stall-hero {
    grid-template-columns: 1fr;
  }
  .dish-card {
    grid-template-columns: 1fr;
  }
  .dish-thumb {
    width: 100%;
    height: 130px;
  }
}
</style>
