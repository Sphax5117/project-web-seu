<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { authState, isAdmin, isRunner, loginUser, logoutUser, registerUser } from "@/stores/auth";

const router = useRouter();

const heroSearch = ref("");
const stalls = ref([]);
const demoAccounts = ref([]);
const loadingStalls = ref(true);

const showAuthModal = ref(false);
const authMode = ref("login");
const formError = ref("");

const loginForm = reactive({
  seuId: "213240101",
  password: "seu2026",
});

const registerForm = reactive({
  seuId: "",
  realName: "",
  pseudonym: "",
  role: "ORDERING_STUDENT",
  password: "",
});

const showOrderingHome = computed(() => !isRunner.value && !isAdmin.value);

const quickDemoPills = computed(() => {
  return [
    demoAccounts.value.find((a) => a.seuId === "213240101"),
    demoAccounts.value.find((a) => a.seuId === "213240202"),
    demoAccounts.value.find((a) => a.seuId === "900000001"),
  ].filter(Boolean);
});

function submitHeroSearch() {
  const q = heroSearch.value.trim();
  router.push(q ? { name: "RestaurantList", query: { q } } : { name: "RestaurantList" });
}

async function loadHomeData() {
  loadingStalls.value = true;
  try {
    const [canteenData, demoData] = await Promise.all([
      apiRequest("/canteens"),
      apiRequest("/auth/demo-accounts"),
    ]);
    stalls.value = canteenData.stalls || [];
    demoAccounts.value = demoData.accounts || [];
  } catch {
    // non-fatal
  } finally {
    loadingStalls.value = false;
  }
}

async function quickLogin(seuId) {
  formError.value = "";
  try {
    await loginUser(seuId, "seu2026");
    showAuthModal.value = false;
  } catch (err) {
    formError.value = err.message;
  }
}

async function handleLogin() {
  formError.value = "";
  try {
    await loginUser(loginForm.seuId, loginForm.password);
    showAuthModal.value = false;
  } catch (err) {
    formError.value = err.message;
  }
}

async function handleRegister() {
  formError.value = "";
  try {
    await registerUser(registerForm);
    showAuthModal.value = false;
  } catch (err) {
    formError.value = err.message;
  }
}

onMounted(loadHomeData);
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <!-- Role-Specific Hero: Ordering Student / Guest -->
      <section v-if="showOrderingHome" class="hero-card">
        <div class="hero-copy">
          <span class="seu-eyebrow">SEU JIULONGHU CAMPUS · PEER-TO-PEER DELIVERY</span>
          <h1 class="hero-title">Fresh canteen meals brought straight to your dorm shelf or door.</h1>
          <p class="seu-subtitle">
            Order from Taoyuan, Meiyuan, and Juyuan canteen windows, pay safely with Campus Card escrow, and coordinate with verified student runners anonymously.
          </p>

          <form class="hero-search" @submit.prevent="submitHeroSearch">
            <input
              v-model="heroSearch"
              class="seu-input hero-input"
              type="search"
              placeholder="Search duck rice, mala xiangguo, noodles, baozi..."
            />
            <button type="submit" class="seu-btn seu-btn-primary hero-submit">
              Find Food →
            </button>
          </form>

          <div class="hero-stats mono">
            <span>3 Canteens Open</span>
            <span>·</span>
            <span>36 Dishes Ready</span>
            <span>·</span>
            <span>¥3.00 Flat Runner Fee</span>
            <span>·</span>
            <span>Zero Phone Sharing</span>
          </div>
        </div>

        <div class="hero-visual">
          <div class="hero-mosaic">
            <img src="/images/food/item-101.jpg" alt="Jinling Crispy Duck" />
            <img src="/images/food/item-201.jpg" alt="Beef Brisket Noodle Soup" />
            <img src="/images/food/item-301.jpg" alt="Sichuan Mala Xiangguo" />
            <img src="/images/food/item-601.jpg" alt="Cantonese Claypot Rice" />
          </div>
        </div>
      </section>

      <!-- Role-Specific Hero: Delivering Runner -->
      <PageHeader
        v-else-if="isRunner"
        eyebrow="DELIVERING RUNNER WORKSPACE"
        title="Deliver campus meals on your walk back."
        subtitle="Check the open pool for pending orders from Taoyuan, Meiyuan, and Juyuan, handle window sold-outs, and earn guaranteed Campus Card payouts."
      >
        <template #actions>
          <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-primary seu-btn-lg">
            Open Runner Pool →
          </router-link>
          <router-link :to="{ name: 'DeliveryCurrentOrder' }" class="seu-btn seu-btn-secondary seu-btn-lg">
            Active Run
          </router-link>
        </template>
      </PageHeader>

      <!-- Role-Specific Hero: Platform Admin -->
      <PageHeader
        v-else-if="isAdmin"
        eyebrow="PLATFORM ADMIN CONSOLE"
        title="SEU Account Verification & Dispute Arbitration."
        subtitle="Review frozen escrow disputes using canteen receipts, drop-off photos, and anonymous chat logs, or verify pending SEU student accounts."
      >
        <template #actions>
          <router-link :to="{ name: 'AdminDashboard' }" class="seu-btn seu-btn-primary seu-btn-lg">
            Open Admin Console →
          </router-link>
          <router-link :to="{ name: 'Balance' }" class="seu-btn seu-btn-secondary seu-btn-lg">
            Escrow Ledger
          </router-link>
        </template>
      </PageHeader>

      <!-- Compact Account & Role Switcher Strip -->
      <BaseCard variant="elevated">
        <div class="seu-between">
          <div class="seu-stack-sm" style="gap: 0.25rem">
            <span class="seu-eyebrow" style="margin-bottom: 0">SEU CAMPUS IDENTITY</span>
            <div v-if="authState.user" class="seu-row">
              <strong>{{ authState.user.pseudonym }}</strong>
              <StatusBadge :status="authState.user.role" tone="brand" />
              <StatusBadge :status="authState.user.isVerified ? 'SEU_VERIFIED' : 'PENDING'" />
              <span
                v-if="authState.user.role !== 'ADMIN'"
                class="mono"
                style="color: var(--brand-primary); font-weight: 700"
              >
                Balance: ¥{{ Number(authState.user.balance || 0).toFixed(2) }}
              </span>
            </div>
            <p v-else class="seu-muted" style="margin: 0">
              Choose a 1-click SEU demo account below or sign in with your Student ID.
            </p>
          </div>

          <div class="seu-btn-row">
            <button
              v-for="acc in quickDemoPills"
              :key="acc.userId"
              type="button"
              class="seu-btn seu-btn-sm"
              :class="authState.user?.seuId === acc.seuId ? 'seu-btn-primary' : 'seu-btn-secondary'"
              @click="quickLogin(acc.seuId)"
            >
              {{
                acc.role === "ORDERING_STUDENT"
                  ? `Buyer: ${acc.pseudonym}`
                  : acc.role === "RUNNER"
                    ? `Runner: ${acc.pseudonym}`
                    : `Admin: ${acc.pseudonym}`
              }}
            </button>
            <button
              type="button"
              class="seu-btn seu-btn-ghost seu-btn-sm"
              @click="showAuthModal = !showAuthModal"
            >
              {{ showAuthModal ? "Hide Sign In" : "Custom Sign In / Register" }}
            </button>
            <button
              v-if="authState.user"
              type="button"
              class="seu-btn seu-btn-ghost seu-btn-sm"
              @click="logoutUser()"
            >
              Sign Out
            </button>
          </div>
        </div>

        <!-- Expandable Custom Sign In / Register Form -->
        <div v-if="showAuthModal" class="drawer-panel">
          <div class="seu-between" style="margin-bottom: 0.75rem">
            <div class="seu-segmented">
              <button type="button" :class="{ active: authMode === 'login' }" @click="authMode = 'login'">
                Sign In
              </button>
              <button type="button" :class="{ active: authMode === 'register' }" @click="authMode = 'register'">
                Register New SEU Account
              </button>
            </div>
            <span class="mono seu-muted" style="font-size: 0.78rem">Demo password: seu2026</span>
          </div>

          <form v-if="authMode === 'login'" class="auth-grid" @submit.prevent="handleLogin">
            <input v-model="loginForm.seuId" class="seu-input mono" type="text" placeholder="SEU ID (e.g. 213240101)" required />
            <input v-model="loginForm.password" class="seu-input" type="password" placeholder="Password" required />
            <button type="submit" class="seu-btn seu-btn-primary">Sign In</button>
          </form>

          <form v-else class="auth-grid" @submit.prevent="handleRegister">
            <input v-model="registerForm.seuId" class="seu-input mono" type="text" placeholder="SEU ID" required />
            <input v-model="registerForm.realName" class="seu-input" type="text" placeholder="Real Name" required />
            <input v-model="registerForm.pseudonym" class="seu-input" type="text" placeholder="Pseudonym" required />
            <select v-model="registerForm.role" class="seu-select">
              <option value="ORDERING_STUDENT">Ordering Student</option>
              <option value="RUNNER">Delivering Runner</option>
            </select>
            <input v-model="registerForm.password" class="seu-input" type="password" placeholder="Password" required />
            <button type="submit" class="seu-btn seu-btn-primary">Create Account</button>
          </form>

          <p v-if="formError" class="error-copy" style="margin-top: 0.6rem">{{ formError }}</p>
        </div>
      </BaseCard>

      <!-- Ordering / Guest View: Featured Canteen Stalls Grid -->
      <section v-if="showOrderingHome" class="seu-stack">
        <div class="seu-between">
          <div>
            <span class="seu-eyebrow">OPEN RIGHT NOW ON JIULONGHU</span>
            <h2 class="section-heading">Popular Canteen Windows</h2>
          </div>
          <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-secondary">
            View All Canteens →
          </router-link>
        </div>

        <p v-if="loadingStalls" class="seu-muted">Loading campus canteen windows...</p>

        <div v-else class="seu-grid-3">
          <router-link
            v-for="stall in stalls"
            :key="stall.stallId"
            :to="{ name: 'RestaurantMenu', params: { id: stall.stallId } }"
            class="stall-tile"
          >
            <div class="stall-cover">
              <img :src="stall.imageUrl" :alt="stall.stallName" />
              <span class="stall-eta mono">{{ stall.estimatedTotalMinutes }} min</span>
            </div>
            <div class="stall-body">
              <div class="seu-between">
                <span class="seu-eyebrow" style="margin-bottom: 0">{{ stall.campusArea }} Canteen</span>
                <span class="mono rating-pill">★ {{ stall.rating.toFixed(1) }}</span>
              </div>
              <h3 class="stall-name">{{ stall.stallName }}</h3>
              <p class="seu-muted" style="margin: 0; font-size: 0.88rem">
                {{ stall.cuisineTag }} · {{ stall.monthlyOrders }}+ orders/mo
              </p>
              <div class="stall-dishes">
                <span v-for="d in stall.sampleItems" :key="d.itemId" class="dish-chip">
                  {{ d.name.split(" (")[0] }} · <span class="mono">¥{{ d.price.toFixed(0) }}</span>
                </span>
              </div>
            </div>
          </router-link>
        </div>
      </section>

      <!-- Runner Quick Cards -->
      <section v-else-if="isRunner" class="seu-grid-2">
        <BaseCard>
          <template #header>
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">UC-02 · OPEN ORDER POOL</span>
              <StatusBadge status="+¥3.00 PER RUN" tone="brand" />
            </div>
          </template>
          <h3 class="role-h3">Claim Orders Along Your Route</h3>
          <p class="seu-muted">
            View pending student orders with pickup stall, dorm destination, and sold-out policy before accepting.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-primary">
              Open Runner Pool →
            </router-link>
          </template>
        </BaseCard>

        <BaseCard>
          <template #header>
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">UC-03 / UC-04 · ACTIVE DELIVERY</span>
              <StatusBadge status="ESCROW PROTECTED" tone="escrow" />
            </div>
          </template>
          <h3 class="role-h3">Manage Window &amp; Drop-Off Proofs</h3>
          <p class="seu-muted">
            Report sold-out dishes, upload canteen receipts, message buyers anonymously, and submit dorm drop-off photos.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryCurrentOrder' }" class="seu-btn seu-btn-secondary">
              Go to Active Run →
            </router-link>
          </template>
        </BaseCard>
      </section>

      <!-- Admin Quick Cards -->
      <section v-else-if="isAdmin" class="seu-grid-2">
        <BaseCard>
          <template #header>
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">UC-06 · ARBITRATION</span>
              <StatusBadge status="FROZEN_DISPUTE" />
            </div>
          </template>
          <h3 class="role-h3">Resolve Frozen Escrow Disputes</h3>
          <p class="seu-muted">
            Inspect receipts, drop-off proofs, buyer evidence photos, and chat logs to refund buyers, pay runners, or split funds.
          </p>
          <template #footer>
            <router-link :to="{ name: 'AdminDashboard' }" class="seu-btn seu-btn-primary">
              Review Disputes →
            </router-link>
          </template>
        </BaseCard>

        <BaseCard>
          <template #header>
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">USER VERIFICATION</span>
              <StatusBadge status="SEU_VERIFIED" />
            </div>
          </template>
          <h3 class="role-h3">Verify SEU Student Accounts</h3>
          <p class="seu-muted">
            Approve newly registered SEU IDs before they can place escrow orders or claim runner deliveries.
          </p>
          <template #footer>
            <router-link :to="{ name: 'AdminDashboard' }" class="seu-btn seu-btn-secondary">
              Manage SEU Users →
            </router-link>
          </template>
        </BaseCard>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hero-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 2.25rem;
  box-shadow: var(--shadow-card);
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 2rem;
  align-items: center;
}

.hero-title {
  font-size: clamp(1.9rem, 3vw, 2.65rem);
  margin: 0;
}

.hero-search {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.4rem;
}

.hero-input {
  flex: 1;
}

.hero-submit {
  flex-shrink: 0;
}

.hero-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 1.1rem;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.hero-mosaic {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

.hero-mosaic img {
  width: 100%;
  height: 120px;
  object-fit: cover;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
  display: block;
}

.drawer-panel {
  margin-top: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
}

.auth-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.75rem;
  align-items: center;
}

.section-heading {
  font-size: 1.55rem;
  margin: 0;
}

.stall-tile {
  text-decoration: none;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.stall-tile:hover {
  transform: translateY(-2px);
  border-color: var(--brand-primary);
  box-shadow: var(--shadow-elevated);
}

.stall-cover {
  position: relative;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-color);
}

.stall-cover img {
  width: 100%;
  height: 155px;
  object-fit: cover;
  display: block;
}

.stall-eta {
  position: absolute;
  right: 0.75rem;
  bottom: 0.75rem;
  background: var(--bg-surface);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-pill);
  padding: 0.24rem 0.65rem;
  font-size: 0.75rem;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.stall-body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
}

.stall-name {
  font-size: 1.14rem;
  margin: 0;
  color: var(--text-primary);
}

.rating-pill {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--warning-fg);
  background: var(--warning-bg);
  border: 1px solid var(--warning-border);
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-pill);
}

.stall-dishes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: auto;
  padding-top: 0.5rem;
}

.dish-chip {
  font-size: 0.75rem;
  color: var(--text-secondary);
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.22rem 0.5rem;
}

.role-h3 {
  font-size: 1.25rem;
  margin: 0;
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-size: 0.88rem;
  font-weight: 600;
}

@media (max-width: 900px) {
  .hero-card {
    grid-template-columns: 1fr;
    padding: 1.5rem;
  }
}
</style>
