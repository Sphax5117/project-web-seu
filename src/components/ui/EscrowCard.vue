<script setup>
import { computed } from "vue";
import StatusBadge from "./StatusBadge.vue";

const props = defineProps({
  seuId: {
    type: String,
    default: "21324XXXX",
  },
  foodCost: {
    type: Number,
    default: 0,
  },
  deliveryFee: {
    type: Number,
    default: 3.0,
  },
  escrowStatus: {
    type: String,
    default: "HELD",
  },
  transactionId: {
    type: String,
    default: "",
  },
  note: {
    type: String,
    default: "Funds are protected in SEU Campus Card escrow until delivery is confirmed.",
  },
});

const activeDeliveryFee = computed(() => (props.foodCost > 0 ? props.deliveryFee : 0));
const totalAmount = computed(() => props.foodCost + activeDeliveryFee.value);
const isSettled = computed(() =>
  ["RELEASED", "COMPLETED"].includes(props.escrowStatus.toUpperCase())
);
const isFrozen = computed(() =>
  ["FROZEN", "DISPUTED", "FROZEN_DISPUTE"].includes(props.escrowStatus.toUpperCase())
);
</script>

<template>
  <div class="escrow-card" :class="{ 'is-settled': isSettled, 'is-frozen': isFrozen }">
    <div class="escrow-banner">
      <div class="escrow-id-group">
        <span class="escrow-chip mono">SEU CARD ESCROW</span>
        <span class="escrow-account mono">ID · {{ seuId }}</span>
        <span v-if="transactionId" class="escrow-tx mono">{{ transactionId }}</span>
      </div>
      <StatusBadge :status="escrowStatus" />
    </div>

    <div class="escrow-body">
      <p class="escrow-note">{{ note }}</p>

      <div class="escrow-breakdown">
        <div class="breakdown-line">
          <span>Food Subtotal</span>
          <span class="mono">¥{{ foodCost.toFixed(2) }}</span>
        </div>
        <div class="breakdown-line">
          <span>Runner Delivery Fee</span>
          <span class="mono">¥{{ activeDeliveryFee.toFixed(2) }}</span>
        </div>
        <div class="breakdown-total">
          <span>Total Escrow</span>
          <strong class="mono">¥{{ totalAmount.toFixed(2) }}</strong>
        </div>
      </div>
    </div>

    <div v-if="$slots.actions" class="escrow-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.escrow-card {
  border-radius: var(--radius-md);
  border: 1px solid var(--escrow-border);
  background: var(--escrow-bg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.escrow-card.is-settled {
  border-color: var(--success-border);
  background: var(--success-bg);
}

.escrow-card.is-frozen {
  border-color: var(--danger-border);
  background: var(--danger-bg);
}

.escrow-banner {
  background: var(--brand-primary);
  color: var(--brand-primary-fg);
  padding: 0.85rem 1.35rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-bottom: 3px solid var(--brand-accent);
}

.escrow-id-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.escrow-chip {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 0.24rem 0.6rem;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.16);
}

.escrow-account,
.escrow-tx {
  font-size: 0.82rem;
  opacity: 0.92;
}

.escrow-body {
  padding: 1.25rem 1.35rem;
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 1.25rem;
  align-items: center;
}

.escrow-note {
  margin: 0;
  font-size: 0.92rem;
  line-height: var(--leading-body);
  color: var(--text-secondary);
}

.escrow-breakdown {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.95rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.breakdown-line {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.breakdown-total {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  padding-top: 0.55rem;
  margin-top: 0.2rem;
  border-top: 1px solid var(--border-color);
  font-size: 0.92rem;
  font-weight: 600;
}

.breakdown-total strong {
  font-size: 1.3rem;
  color: var(--brand-primary);
}

.escrow-actions {
  padding: 1rem 1.35rem 1.2rem;
  border-top: 1px solid var(--escrow-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.9rem;
}

@media (max-width: 720px) {
  .escrow-body {
    grid-template-columns: 1fr;
  }
}
</style>
