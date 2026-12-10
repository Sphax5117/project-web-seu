<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { BaseCard, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { authState, loginUser, setLatestOrderId } from "@/stores/auth";
import { cleanLocation, cleanStallName } from "@/utils/format";

const route = useRoute();
const router = useRouter();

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
const soldOutStrategy = ref("PROMPT_90S");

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
      label: cat,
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
    const menuData = await apiRequest(`/stalls/${id}`);
    stall.value = menuData.stall;
    menuItems.value = menuData.items || [];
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
    errorMsg.value = "Sign in as a buyer to place an order.";
    return;
  }
  if (!selectedCartItems.value.length) {
    errorMsg.value = "Add at least one item to your order.";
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
      <div>
        <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-ghost seu-btn-sm">
          ← Canteens
        </router-link>
      </div>

      <p v-if="loading" class="seu-muted">Loading menu...</p>

      <template v-else-if="stall">
        <!-- Stall Header -->
        <section class="stall-hero">
          <img :src="stall.imageUrl" :alt="cleanStallName(stall.stallName)" class="stall-hero-art" />
          <div class="stall-hero-info">
            <h1 class="stall-hero-title">{{ cleanStallName(stall.stallName) }}</h1>
            <p class="seu-muted" style="margin: 0">
              {{ stall.canteenName }} — {{ cleanLocation(stall.canteenLocation) }}
            </p>
            <div class="hero-meta-row">
              <span>~{{ stall.avgWaitingTime }} min prep</span>
              <span>·</span>
              <span>{{ stall.openHours }}</span>
              <span>·</span>
              <span>¥{{ DELIVERY_FEE.toFixed(2) }} delivery</span>
            </div>
          </div>
        </section>

        <!-- Menu Left | Order Bag Right -->
        <div class="menu-layout">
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
                        v-if="item.badge === 'Spicy'"
                        status="Spicy"
                        tone="danger"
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

          <aside class="bag-sticky">
            <BaseCard>
              <template #header>
                <div class="seu-between">
                  <h2 class="bag-title">
                    Your order<span v-if="totalItemCount > 0"> ({{ totalItemCount }})</span>
                  </h2>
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

              <div v-if="!selectedCartItems.length" class="empty-bag">
                <p class="seu-muted" style="margin: 0">No items selected yet.</p>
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

              <div class="seu-grid-2-tight">
                <label class="seu-field">
                  <span class="seu-label">Dorm</span>
                  <select v-model="dormCluster" class="seu-select">
                    <option value="Taoyuan Cluster">Taoyuan</option>
                    <option value="Meiyuan Cluster">Meiyuan</option>
                    <option value="Juyuan Cluster">Juyuan</option>
                  </select>
                </label>

                <div class="seu-grid-2-tight">
                  <label class="seu-field">
                    <span class="seu-label">Building</span>
                    <input v-model.number="buildingNumber" class="seu-input mono" type="number" min="1" max="30" />
                  </label>
                  <label class="seu-field">
                    <span class="seu-label">Room</span>
                    <input v-model.number="roomNumber" class="seu-input mono" type="number" min="101" max="999" />
                  </label>
                </div>
              </div>

              <div class="seu-stack-sm">
                <span class="seu-label">Drop-off</span>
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
                <span class="seu-label">Note (optional)</span>
                <input
                  v-model="deliveryNote"
                  class="seu-input"
                  type="text"
                  placeholder="e.g. No cilantro, leave on Row B"
                />
              </label>

              <div class="seu-stack-sm">
                <span class="seu-label">If sold out</span>
                <div class="seu-segmented is-full">
                  <button
                    type="button"
                    :class="{ active: soldOutStrategy === 'PROMPT_90S' }"
                    @click="soldOutStrategy = 'PROMPT_90S'"
                  >
                    90s prompt
                  </button>
                  <button
                    type="button"
                    :class="{ active: soldOutStrategy === 'AUTO_CANCEL' }"
                    @click="soldOutStrategy = 'AUTO_CANCEL'"
                  >
                    Auto-cancel
                  </button>
                </div>
              </div>

              <div
                v-if="!authState.user || authState.user.role !== 'ORDERING_STUDENT'"
                class="seu-subpanel seu-between"
              >
                <span class="seu-muted" style="font-size: 0.84rem">
                  Sign in as a buyer to place an order.
                </span>
                <button type="button" class="seu-btn seu-btn-secondary seu-btn-sm" @click="quickBuyerSignIn">
                  Demo buyer
                </button>
              </div>

              <div class="seu-subpanel seu-stack-sm">
                <div class="seu-between" style="font-size: 0.88rem">
                  <span class="seu-muted">Subtotal</span>
                  <span class="mono">¥{{ foodSubtotal.toFixed(2) }}</span>
                </div>
                <div class="seu-between" style="font-size: 0.88rem">
                  <span class="seu-muted">Delivery</span>
                  <span class="mono">¥{{ (foodSubtotal > 0 ? DELIVERY_FEE : 0).toFixed(2) }}</span>
                </div>
                <hr class="seu-divider" />
                <div class="seu-between">
                  <strong>Total</strong>
                  <strong class="mono" style="font-size: 1.18rem; color: var(--brand-primary)">
                    ¥{{ totalEscrow.toFixed(2) }}
                  </strong>
                </div>
                <p v-if="authState.user" class="seu-muted" style="margin: 0; font-size: 0.82rem">
                  Card balance: <span class="mono">¥{{ Number(authState.user.balance).toFixed(2) }}</span>
                </p>
              </div>

              <button
                type="button"
                class="seu-btn seu-btn-primary"
                style="width: 100%"
                :disabled="submitting || foodSubtotal <= 0"
                @click="placeOrder"
              >
                {{
                  submitting
                    ? "Placing order..."
                    : foodSubtotal > 0
                      ? `Place order · ¥${totalEscrow.toFixed(2)}`
                      : "Add items to order"
                }}
              </button>

              <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>
            </BaseCard>
          </aside>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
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
  margin: 0 0 0.35rem;
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.65rem;
  font-size: 0.86rem;
  color: var(--text-secondary);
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
