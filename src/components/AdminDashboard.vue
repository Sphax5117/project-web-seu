<script setup>
import { onMounted, onUnmounted, reactive, ref } from "vue";
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { onSocketEvent } from "@/services/socket";
import { isAdmin } from "@/stores/auth";
import { cleanStallName } from "@/utils/format";

const activeTab = ref("disputes");
const disputes = ref([]);
const users = ref([]);
const adminNotes = reactive({});
const loading = ref(true);
const busyId = ref("");
const errorMsg = ref("");

function formatRole(role) {
  if (role === "RUNNER") return "Runner";
  if (role === "ADMIN") return "Admin";
  return "Buyer";
}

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
      <PageHeader title="Admin">
        <template #actions>
          <div class="seu-segmented">
            <button type="button" :class="{ active: activeTab === 'disputes' }" @click="activeTab = 'disputes'">
              Disputes ({{ disputes.length }})
            </button>
            <button type="button" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
              Users ({{ users.length }})
            </button>
          </div>
        </template>
      </PageHeader>

      <BaseCard v-if="!isAdmin">
        <p class="seu-muted">
          Switch to an admin account on the Home page to review disputes or verify users.
        </p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Switch account
          </router-link>
        </template>
      </BaseCard>

      <p v-else-if="loading" class="seu-muted">Loading...</p>

      <template v-else>
        <p v-if="errorMsg" class="error-copy">{{ errorMsg }}</p>

        <!-- Disputes Tab -->
        <div v-if="activeTab === 'disputes'" class="seu-stack">
          <BaseCard v-if="!disputes.length">
            <p class="seu-muted">No open or past disputes.</p>
          </BaseCard>

          <BaseCard
            v-for="d in disputes"
            :key="d.disputeId"
            :variant="d.status === 'OPEN' ? 'danger' : 'surface'"
          >
            <template #header>
              <div class="seu-between">
                <div>
                  <h2 class="card-h2">{{ cleanStallName(d.stallName) }}</h2>
                  <p class="seu-muted" style="margin: 0.2rem 0 0">
                    {{ d.canteenName }} · Order {{ d.orderId }} · Buyer: {{ d.buyer.realName }} ({{ d.buyer.seuId }}) ·
                    Runner: {{ d.runner ? `${d.runner.realName} (${d.runner.seuId})` : "N/A" }}
                  </p>
                </div>
                <StatusBadge :status="d.status" />
              </div>
            </template>

            <div class="seu-subpanel">
              <strong>Dispute reason</strong>
              <p class="seu-muted" style="margin: 0.25rem 0 0">{{ d.reason }}</p>
              <p class="mono" style="margin: 0.45rem 0 0; font-weight: 700; color: var(--brand-primary)">
                Amount: ¥{{ d.escrow.totalHeldAmount.toFixed(2) }}
              </p>
            </div>

            <div class="seu-grid-3">
              <div class="evidence-box">
                <span class="seu-label">Receipt</span>
                <img v-if="d.receiptPhotoUrl" :src="d.receiptPhotoUrl" alt="Receipt" />
                <p v-else class="seu-muted">None</p>
              </div>
              <div class="evidence-box">
                <span class="seu-label">Drop-off</span>
                <img v-if="d.dropOffPhotoUrl" :src="d.dropOffPhotoUrl" alt="Drop-off" />
                <p v-else class="seu-muted">None</p>
              </div>
              <div class="evidence-box">
                <span class="seu-label">Buyer photo</span>
                <img :src="d.evidencePhotoUrl" alt="Buyer evidence" />
              </div>
            </div>

            <div v-if="d.chatLogs.length" class="seu-subpanel seu-stack-sm">
              <strong>Chat</strong>
              <div v-for="msg in d.chatLogs" :key="msg.message_id" style="font-size: 0.88rem">
                <strong>{{ msg.sender_pseudonym }}:</strong> {{ msg.content }}
              </div>
            </div>

            <template v-if="d.status === 'OPEN'" #footer>
              <div class="seu-stack">
                <label class="seu-field">
                  <span class="seu-label">Resolution note (optional)</span>
                  <input
                    v-model="adminNotes[d.disputeId]"
                    class="seu-input"
                    type="text"
                    placeholder="Reason for decision"
                  />
                </label>
                <div class="seu-btn-row">
                  <button
                    type="button"
                    class="seu-btn seu-btn-danger"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'REFUND_BUYER')"
                  >
                    Refund buyer
                  </button>
                  <button
                    type="button"
                    class="seu-btn seu-btn-primary"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'SPLIT_FUNDS')"
                  >
                    Split 50/50
                  </button>
                  <button
                    type="button"
                    class="seu-btn seu-btn-success"
                    :disabled="busyId === d.disputeId"
                    @click="resolveDispute(d.disputeId, 'PAY_RUNNER')"
                  >
                    Pay runner
                  </button>
                </div>
              </div>
            </template>

            <template v-else #footer>
              <div style="color: var(--success-fg); font-weight: 600">
                Resolved: {{ d.resolutionDecision }}
              </div>
            </template>
          </BaseCard>
        </div>

        <!-- Users Tab -->
        <BaseCard v-else>
          <template #header>
            <h2 class="card-h2">Campus accounts</h2>
          </template>

          <div class="seu-stack-sm">
            <div v-for="u in users" :key="u.userId" class="seu-subpanel seu-between">
              <div>
                <div class="seu-row" style="gap: 0.55rem">
                  <strong>{{ u.realName }}</strong>
                  <span class="seu-muted">{{ u.pseudonym }} · {{ formatRole(u.role) }}</span>
                </div>
                <div class="mono seu-muted" style="font-size: 0.8rem">
                  ID: {{ u.seuId }} · ¥{{ u.balance.toFixed(2) }}
                </div>
              </div>

              <button
                v-if="!u.isVerified"
                type="button"
                class="seu-btn seu-btn-primary seu-btn-sm"
                :disabled="busyId === u.userId"
                @click="verifyUser(u.userId)"
              >
                Verify
              </button>
              <StatusBadge v-else status="SEU_VERIFIED" />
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
