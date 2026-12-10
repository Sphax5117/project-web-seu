<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState, refreshUser } from "@/stores/auth";
import { cleanStallName, formatActionLabel } from "@/utils/format";

const summary = ref(null);
const loading = ref(true);
const toppingUp = ref(false);
const errorMsg = ref("");

async function fetchBalance() {
  if (!authState.user) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    summary.value = await apiRequest("/balance");
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function topUp(amount) {
  toppingUp.value = true;
  errorMsg.value = "";
  try {
    await apiRequest("/balance/topup", {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
    await refreshUser();
    await fetchBalance();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    toppingUp.value = false;
  }
}

let offBalance = null;
onMounted(() => {
  fetchBalance();
  offBalance = onSocketEvent("balance:updated", fetchBalance);
});

onUnmounted(() => {
  if (offBalance) offBalance();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader title="Wallet">
        <template #actions>
          <button
            v-if="authState.user"
            type="button"
            class="seu-btn seu-btn-secondary"
            :disabled="toppingUp"
            @click="topUp(50)"
          >
            +¥50
          </button>
          <button
            v-if="authState.user"
            type="button"
            class="seu-btn seu-btn-primary"
            :disabled="toppingUp"
            @click="topUp(100)"
          >
            +¥100
          </button>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Sign in on the Home page to view your wallet.</p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Sign in
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading wallet...</p>

      <template v-else-if="summary">
        <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>

        <div class="seu-grid-3">
          <BaseCard variant="escrow">
            <span class="seu-muted">Available</span>
            <div class="stat-value mono">¥{{ summary.balance.toFixed(2) }}</div>
          </BaseCard>

          <BaseCard>
            <span class="seu-muted">In escrow</span>
            <div class="stat-value mono">¥{{ (summary.heldTotal + summary.frozenTotal).toFixed(2) }}</div>
          </BaseCard>

          <BaseCard>
            <span class="seu-muted">Settled</span>
            <div class="stat-value mono">¥{{ summary.settledTotal.toFixed(2) }}</div>
          </BaseCard>
        </div>

        <div class="seu-grid-2">
          <BaseCard>
            <template #header>
              <h2 class="card-h2">Transactions</h2>
            </template>

            <p v-if="!summary.transactions.length" class="seu-muted">No transactions yet.</p>
            <div v-else class="seu-stack-sm">
              <div v-for="tx in summary.transactions" :key="tx.transactionId" class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <strong>{{ cleanStallName(tx.stallName) }}</strong>
                  <StatusBadge :status="tx.escrowStatus" />
                </div>
                <div class="seu-between">
                  <span class="seu-muted">{{ tx.canteenName }} · Order {{ tx.orderId }}</span>
                  <strong class="mono" style="color: var(--brand-primary)">
                    ¥{{ tx.totalHeldAmount.toFixed(2) }}
                  </strong>
                </div>
                <div v-if="tx.compensationAmount > 0" class="mono" style="font-size: 0.8rem; color: var(--warning-fg)">
                  Walking fee: ¥{{ tx.compensationAmount.toFixed(2) }}
                </div>
              </div>
            </div>
          </BaseCard>

          <BaseCard>
            <template #header>
              <h2 class="card-h2">Recent activity</h2>
            </template>

            <div class="seu-stack-sm">
              <div v-for="log in summary.auditLogs" :key="log.logId" class="seu-subpanel seu-stack-sm">
                <strong style="font-size: 0.9rem">{{ formatActionLabel(log.eventAction) }}</strong>
                <p class="seu-muted" style="margin: 0; font-size: 0.86rem">{{ log.details }}</p>
              </div>
            </div>
          </BaseCard>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: var(--brand-primary);
}

.card-h2 {
  font-size: 1.25rem;
  margin: 0;
}
</style>
