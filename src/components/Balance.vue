<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { authState, pushToast, refreshUser } from "@/stores/auth";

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
    const data = await apiRequest("/balance/topup", {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
    await refreshUser();
    await fetchBalance();
    pushToast("Campus Card Top-Up", `Added +¥${amount}. New balance: ¥${data.balance.toFixed(2)}.`, "success");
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
      <PageHeader
        eyebrow="ESCROW &amp; SETTLEMENT · SEU CAMPUS CARD"
        title="Campus Card Balance &amp; Escrow Ledger"
        subtitle="Track available funds, active held escrow deposits, runner payouts, walking compensations, and system audit records."
      >
        <template #actions>
          <button
            v-if="authState.user"
            type="button"
            class="seu-btn seu-btn-secondary"
            :disabled="toppingUp"
            @click="topUp(50)"
          >
            +¥50 Top Up
          </button>
          <button
            v-if="authState.user"
            type="button"
            class="seu-btn seu-btn-primary"
            :disabled="toppingUp"
            @click="topUp(100)"
          >
            +¥100 Top Up
          </button>
        </template>
      </PageHeader>

      <BaseCard v-if="!authState.user">
        <p class="seu-muted">Sign in with your SEU account on the Home page to view your Campus Card balance and escrow ledger.</p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Sign In on Home →
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading Campus Card ledger...</p>

      <template v-else-if="summary">
        <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>

        <div class="seu-grid-3">
          <BaseCard variant="escrow">
            <span class="seu-eyebrow">AVAILABLE BALANCE</span>
            <div class="stat-value mono">¥{{ summary.balance.toFixed(2) }}</div>
            <p class="seu-muted" style="margin: 0">SEU ID: <span class="mono">{{ authState.user.seuId }}</span></p>
          </BaseCard>

          <BaseCard>
            <span class="seu-eyebrow">IN ESCROW / FROZEN</span>
            <div class="stat-value mono">¥{{ (summary.heldTotal + summary.frozenTotal).toFixed(2) }}</div>
            <p class="seu-muted" style="margin: 0">
              Held: <span class="mono">¥{{ summary.heldTotal.toFixed(2) }}</span> ·
              Frozen: <span class="mono">¥{{ summary.frozenTotal.toFixed(2) }}</span>
            </p>
          </BaseCard>

          <BaseCard>
            <span class="seu-eyebrow">SETTLED VOLUME</span>
            <div class="stat-value mono">¥{{ summary.settledTotal.toFixed(2) }}</div>
            <p class="seu-muted" style="margin: 0">Released payouts &amp; walking fees</p>
          </BaseCard>
        </div>

        <div class="seu-grid-2">
          <BaseCard>
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">ESCROW LEDGER</span>
                  <h2 class="card-h2">Escrow Transactions</h2>
                </div>
                <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" @click="fetchBalance">
                  Refresh
                </button>
              </div>
            </template>

            <p v-if="!summary.transactions.length" class="seu-muted">No escrow transactions yet.</p>
            <div v-else class="seu-stack-sm">
              <div v-for="tx in summary.transactions" :key="tx.transactionId" class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <div>
                    <strong class="mono">{{ tx.transactionId }}</strong>
                    <span class="seu-muted mono" style="margin-left: 0.45rem">Order #{{ tx.orderId }}</span>
                  </div>
                  <StatusBadge :status="tx.escrowStatus" />
                </div>
                <div class="seu-between">
                  <span class="seu-muted">{{ tx.canteenName }} · {{ tx.stallName }}</span>
                  <strong class="mono" style="color: var(--brand-primary)">
                    ¥{{ tx.totalHeldAmount.toFixed(2) }}
                  </strong>
                </div>
                <div v-if="tx.compensationAmount > 0" class="mono" style="font-size: 0.8rem; color: var(--warning-fg)">
                  Runner Walking Compensation: ¥{{ tx.compensationAmount.toFixed(2) }}
                </div>
              </div>
            </div>
          </BaseCard>

          <BaseCard>
            <template #header>
              <div>
                <span class="seu-eyebrow">AUDITLOGGER TRAIL</span>
                <h2 class="card-h2">Recent System Audit Events</h2>
              </div>
            </template>

            <div class="seu-stack-sm">
              <div v-for="log in summary.auditLogs" :key="log.logId" class="seu-subpanel seu-stack-sm">
                <div class="seu-between">
                  <StatusBadge :status="log.eventAction" tone="brand" />
                  <span class="mono seu-muted" style="font-size: 0.76rem">
                    {{ log.entityType }} · {{ log.entityId }}
                  </span>
                </div>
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
