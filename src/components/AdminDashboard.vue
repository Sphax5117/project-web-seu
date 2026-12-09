<script setup>
import { onMounted, onUnmounted, reactive, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { isAdmin, pushToast } from "@/stores/auth";

const activeTab = ref("disputes"); // 'disputes' | 'users'
const disputes = ref([]);
const users = ref([]);
const adminNotes = reactive({});
const loading = ref(true);
const busyId = ref("");
const errorMsg = ref("");

async function loadAdminData() {
  if (!isAdmin.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMsg.value = "";
  try {
    const [disputeRes, userRes] = await Promise.all([
      apiRequest("/admin/disputes"),
      apiRequest("/admin/users"),
    ]);
    disputes.value = disputeRes.disputes || [];
    users.value = userRes.users || [];
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function resolveDispute(disputeId, decision) {
  busyId.value = disputeId;
  errorMsg.value = "";
  try {
    await apiRequest(`/admin/disputes/${disputeId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ decision, note: adminNotes[disputeId] || "" }),
    });
    pushToast("Dispute Resolved", `Arbitrated ${disputeId} (${decision}).`, "success");
    await loadAdminData();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busyId.value = "";
  }
}

async function verifyUser(userId) {
  busyId.value = userId;
  errorMsg.value = "";
  try {
    await apiRequest(`/admin/users/${userId}/verify`, { method: "POST" });
    pushToast("User Verified", "SEU account verified for platform access.", "success");
    await loadAdminData();
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    busyId.value = "";
  }
}

let offDispute = null;
onMounted(() => {
  loadAdminData();
  offDispute = onSocketEvent("dispute:updated", loadAdminData);
});

onUnmounted(() => {
  if (offDispute) offDispute();
});
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        eyebrow="PLATFORM ADMIN · UC-06 &amp; USER VERIFICATION"
        title="Dispute Arbitration &amp; SEU Account Verification"
        subtitle="Review canteen receipts, runner drop-off proofs, buyer evidence photos, and anonymous chat logs to settle frozen escrow disputes."
      >
        <template #actions>
          <div class="seu-segmented">
            <button type="button" :class="{ active: activeTab === 'disputes' }" @click="activeTab = 'disputes'">
              Disputes ({{ disputes.length }})
            </button>
            <button type="button" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
              SEU Users ({{ users.length }})
            </button>
          </div>
        </template>
      </PageHeader>

      <BaseCard v-if="!isAdmin">
        <p class="seu-muted">
          Sign in with the Platform Admin account (<code class="mono">SEU_Admin_01</code> / <code class="mono">900000001</code>) on the Home page to arbitrate disputes or verify accounts.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Switch to Admin Account →
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading admin console...</p>

      <template v-else>
        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>

        <!-- Tab 1: Disputes -->
        <div v-if="activeTab === 'disputes'" class="seu-stack">
          <BaseCard v-if="!disputes.length">
            <p class="seu-muted">
              No frozen disputes exist right now. When a buyer reports a missing or damaged order within 15 minutes, it appears here for arbitration.
            </p>
          </BaseCard>

          <BaseCard
            v-for="d in disputes"
            :key="d.disputeId"
            :variant="d.status === 'OPEN' ? 'danger' : 'surface'"
          >
            <template #header>
              <div class="seu-between">
                <div>
                  <span class="seu-eyebrow">DISPUTE #{{ d.disputeId }} · ORDER #{{ d.orderId }}</span>
                  <h2 class="card-h2">{{ d.canteenName }} · {{ d.stallName }}</h2>
                  <p class="seu-muted" style="margin: 0.2rem 0 0">
                    Buyer: <strong class="mono">{{ d.buyer.realName }} ({{ d.buyer.seuId }})</strong> ·
                    Runner: <strong class="mono">{{ d.runner ? `${d.runner.realName} (${d.runner.seuId})` : "N/A" }}</strong>
                  </p>
                </div>
                <div class="seu-row">
                  <StatusBadge :status="d.escrow.escrowStatus" />
                  <StatusBadge :status="d.status" />
                </div>
              </div>
            </template>

            <div class="seu-subpanel">
              <strong>Buyer Dispute Reason:</strong>
              <p class="seu-muted" style="margin: 0.25rem 0 0">{{ d.reason }}</p>
              <p class="mono" style="margin: 0.45rem 0 0; font-weight: 700; color: var(--brand-primary)">
                Frozen Escrow: ¥{{ d.escrow.totalHeldAmount.toFixed(2) }} ({{ d.escrow.transactionId }})
              </p>
            </div>

            <div class="seu-grid-3">
              <div class="evidence-box">
                <span class="seu-label">1. Canteen Receipt</span>
                <img v-if="d.receiptPhotoUrl" :src="d.receiptPhotoUrl" alt="Canteen receipt" />
                <p v-else class="seu-muted">No receipt uploaded</p>
              </div>
              <div class="evidence-box">
                <span class="seu-label">2. Runner Drop-Off Photo</span>
                <img v-if="d.dropOffPhotoUrl" :src="d.dropOffPhotoUrl" alt="Drop-off photo" />
                <p v-else class="seu-muted">No drop-off photo</p>
              </div>
              <div class="evidence-box">
                <span class="seu-label">3. Buyer Evidence Photo</span>
                <img :src="d.evidencePhotoUrl" alt="Buyer dispute evidence" />
              </div>
            </div>

            <div v-if="d.chatLogs.length" class="seu-subpanel seu-stack-sm">
              <span class="seu-eyebrow" style="margin-bottom: 0">ANONYMOUS CHAT LOG</span>
              <div v-for="msg in d.chatLogs" :key="msg.message_id" style="font-size: 0.88rem">
                <strong class="mono">{{ msg.sender_pseudonym }}:</strong> {{ msg.content }}
              </div>
            </div>

            <template v-if="d.status === 'OPEN'" #footer>
              <div class="seu-stack">
                <label class="seu-field">
                  <span class="seu-label">Arbitration Note (Saved to Audit Log)</span>
                  <input
                    v-model="adminNotes[d.disputeId]"
                    class="seu-input"
                    type="text"
                    placeholder="e.g. Packaging damaged in transit; 50/50 split approved."
                  />
                </label>
                <div class="seu-btn-row">
                  <button
                    type="button"
                    class="seu-btn seu-btn-danger"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'REFUND_BUYER')"
                  >
                    Refund Buyer 100%
                  </button>
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'SPLIT_FUNDS')"
                  >
                    Split Escrow 50 / 50
                  </button>
                  <button
                    type="button"
                    class="seu-btn seu-btn-success"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'PAY_RUNNER')"
                  >
                    Pay Runner 100%
                  </button>
                </div>
              </div>
            </template>

            <template v-else #footer>
              <div class="mono" style="color: var(--success-fg); font-weight: 700">
                Resolved: {{ d.resolutionDecision }}
              </div>
            </template>
          </BaseCard>
        </div>

        <!-- Tab 2: SEU User Verification -->
        <BaseCard v-else>
          <template #header>
            <div>
              <span class="seu-eyebrow">ADMIN · VERIFYUSER</span>
              <h2 class="card-h2">SEU Campus Accounts</h2>
            </div>
          </template>

          <div class="seu-stack-sm">
            <div v-for="u in users" :key="u.userId" class="seu-subpanel seu-between">
              <div>
                <div class="seu-row" style="gap: 0.55rem">
                  <strong>{{ u.realName }}</strong>
                  <span class="mono seu-muted">({{ u.pseudonym }})</span>
                  <StatusBadge :status="u.role" tone="brand" />
                  <StatusBadge :status="u.isVerified ? 'SEU_VERIFIED' : 'PENDING'" />
                </div>
                <div class="mono seu-muted" style="font-size: 0.8rem">
                  SEU ID: {{ u.seuId }} · Balance: ¥{{ u.balance.toFixed(2) }}
                </div>
              </div>

              <button
                v-if="!u.isVerified"
                type="button"
                class="seu-btn seu-btn-primary seu-btn-sm"
                :disabled="busyId === u.userId"
                @click="verifyUser(u.userId)"
              >
                Verify SEU Account
              </button>
              <span v-else class="mono" style="color: var(--success-fg); font-size: 0.82rem; font-weight: 700">
                Verified
              </span>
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

.evidence-box {
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.evidence-box img {
  width: 100%;
  max-height: 180px;
  object-fit: contain;
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
}

.error-copy {
  margin: 0;
  color: var(--danger-fg);
  font-weight: 600;
}
</style>
