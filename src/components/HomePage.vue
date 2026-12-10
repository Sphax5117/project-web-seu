<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { BaseCard, PageHeader } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { authState, isAdmin, isRunner, loginUser, registerUser } from "@/stores/auth";
import { cleanStallName } from "@/utils/format";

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
      <!-- Ordering Student / Guest -->
      <section v-if="showOrderingHome" class="home-intro">
        <h1 class="seu-title">Order from campus canteens</h1>
        <form class="hero-search" @submit.prevent="submitHeroSearch">
          <input
            v-model="heroSearch"
            class="seu-input hero-input"
            type="search"
            placeholder="Search dishes or stalls..."
          />
          <button type="submit" class="seu-btn seu-btn-primary">Search</button>
        </form>
      </section>

      <!-- Delivering Runner -->
      <PageHeader
        v-else-if="isRunner"
        title="Runner"
        subtitle="Claim open orders and deliver meals across campus."
      />

      <!-- Platform Admin -->
      <PageHeader
        v-else-if="isAdmin"
        title="Admin"
        subtitle="Review disputes and verify student accounts."
      />

      <!-- Compact Account Switcher -->
      <section class="account-strip">
        <div class="seu-between">
          <div class="account-status">
            <span v-if="authState.user" class="seu-muted">
              Signed in as <strong style="color: var(--text-primary)">{{ authState.user.pseudonym }}</strong>
            </span>
            <span v-else class="seu-muted">Demo accounts</span>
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
                  ? "Buyer"
                  : acc.role === "RUNNER"
                    ? "Runner"
                    : "Admin"
              }}
            </button>
            <button
              type="button"
              class="seu-btn seu-btn-ghost seu-btn-sm"
              @click="showAuthModal = !showAuthModal"
            >
              {{ showAuthModal ? "Close" : "Sign in / Register" }}
            </button>
          </div>
        </div>

        <div v-if="showAuthModal" class="drawer-panel">
          <div class="seu-between" style="margin-bottom: 0.75rem">
            <div class="seu-segmented">
              <button type="button" :class="{ active: authMode === 'login' }" @click="authMode = 'login'">
                Sign in
              </button>
              <button type="button" :class="{ active: authMode === 'register' }" @click="authMode = 'register'">
                Register
              </button>
            </div>
            <span class="mono seu-muted" style="font-size: 0.78rem">Demo password: seu2026</span>
          </div>

          <form v-if="authMode === 'login'" class="auth-grid" @submit.prevent="handleLogin">
            <input v-model="loginForm.seuId" class="seu-input mono" type="text" placeholder="SEU ID" required />
            <input v-model="loginForm.password" class="seu-input" type="password" placeholder="Password" required />
            <button type="submit" class="seu-btn seu-btn-primary">Sign in</button>
          </form>

          <form v-else class="auth-grid" @submit.prevent="handleRegister">
            <input v-model="registerForm.seuId" class="seu-input mono" type="text" placeholder="SEU ID" required />
            <input v-model="registerForm.realName" class="seu-input" type="text" placeholder="Full name" required />
            <input v-model="registerForm.pseudonym" class="seu-input" type="text" placeholder="Display alias" required />
            <select v-model="registerForm.role" class="seu-select">
              <option value="ORDERING_STUDENT">Buyer</option>
              <option value="RUNNER">Runner</option>
            </select>
            <input v-model="registerForm.password" class="seu-input" type="password" placeholder="Password" required />
            <button type="submit" class="seu-btn seu-btn-primary">Create account</button>
          </form>

          <p v-if="formError" class="error-copy" style="margin-top: 0.6rem">{{ formError }}</p>
        </div>
      </section>

      <!-- Ordering / Guest View: Canteens Grid -->
      <section v-if="showOrderingHome" class="seu-stack">
        <div class="seu-between">
          <h2 class="section-heading">Canteens</h2>
          <router-link :to="{ name: 'RestaurantList' }" class="seu-btn seu-btn-secondary seu-btn-sm">
            All canteens
          </router-link>
        </div>

        <p v-if="loadingStalls" class="seu-muted">Loading canteens...</p>

        <div v-else class="seu-grid-3">
          <router-link
            v-for="stall in stalls"
            :key="stall.stallId"
            :to="{ name: 'RestaurantMenu', params: { id: stall.stallId } }"
            class="stall-tile"
          >
            <div class="stall-cover">
              <img :src="stall.imageUrl" :alt="cleanStallName(stall.stallName)" />
            </div>
            <div class="stall-body">
              <h3 class="stall-name">{{ cleanStallName(stall.stallName) }}</h3>
              <p class="seu-muted" style="margin: 0; font-size: 0.88rem">
                {{ stall.campusArea }} Canteen · ~{{ stall.estimatedTotalMinutes }} min · ★ {{ stall.rating.toFixed(1) }}
              </p>
            </div>
          </router-link>
        </div>
      </section>

      <!-- Runner Quick Cards -->
      <section v-else-if="isRunner" class="seu-grid-2">
        <BaseCard>
          <template #header>
            <h3 class="role-h3">Available orders</h3>
          </template>
          <p class="seu-muted">
            See open orders from Taoyuan, Meiyuan, and Juyuan canteens along your route.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryAvailableOrder' }" class="seu-btn seu-btn-primary">
              Browse orders
            </router-link>
          </template>
        </BaseCard>

        <BaseCard>
          <template #header>
            <h3 class="role-h3">Active delivery</h3>
          </template>
          <p class="seu-muted">
            Upload receipts, message buyers, and mark orders delivered.
          </p>
          <template #footer>
            <router-link :to="{ name: 'DeliveryCurrentOrder' }" class="seu-btn seu-btn-secondary">
              View active order
            </router-link>
          </template>
        </BaseCard>
      </section>

      <!-- Admin Quick Cards -->
      <section v-else-if="isAdmin" class="seu-grid-2">
        <BaseCard>
          <template #header>
            <h3 class="role-h3">Disputes</h3>
          </template>
          <p class="seu-muted">
            Review receipts, drop-off photos, and chat logs to settle frozen escrow orders.
          </p>
          <template #footer>
            <router-link :to="{ name: 'AdminDashboard' }" class="seu-btn seu-btn-primary">
              Review disputes
            </router-link>
          </template>
        </BaseCard>

        <BaseCard>
          <template #header>
            <h3 class="role-h3">Student accounts</h3>
          </template>
          <p class="seu-muted">
            Verify newly registered SEU accounts before they can order or deliver.
          </p>
          <template #footer>
            <router-link :to="{ name: 'AdminDashboard' }" class="seu-btn seu-btn-secondary">
              Manage accounts
            </router-link>
          </template>
        </BaseCard>
      </section>
    </div>
  </div>
</template>

<style scoped>
.home-intro {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.hero-search {
  display: flex;
  gap: 0.75rem;
  max-width: 640px;
}

.hero-input {
  flex: 1;
}

.account-strip {
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem 1.35rem;
}

.drawer-panel {
  margin-top: 1rem;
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
  font-size: 1.45rem;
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
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-color);
}

.stall-cover img {
  width: 100%;
  height: 165px;
  object-fit: cover;
  display: block;
}

.stall-body {
  padding: 1.25rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.stall-name {
  font-size: 1.12rem;
  margin: 0;
  color: var(--text-primary);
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

@media (max-width: 640px) {
  .hero-search {
    flex-direction: column;
  }
}
</style>
