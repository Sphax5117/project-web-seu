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
    default: "",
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
    <div class="escrow-header">
      <div class="escrow-title-row">
        <span class="escrow-title">Campus Card Escrow</span>
        <span v-if="transactionId" class="escrow-tx mono">{{ transactionId }}</span>
      </div>
      <StatusBadge :status="escrowStatus" />
    </div>

    <div class="escrow-breakdown">
      <div class="breakdown-line">
        <span>Subtotal</span>
        <span class="mono">¥{{ foodCost.toFixed(2) }}</span>
      </div>
      <div class="breakdown-line">
        <span>Delivery</span>
        <span class="mono">¥{{ activeDeliveryFee.toFixed(2) }}</span>
      </div>
      <div class="breakdown-total">
        <span>Total</span>
        <strong class="mono">¥{{ totalAmount.toFixed(2) }}</strong>
      </div>
    </div>

    <p v-if="note" class="escrow-note">{{ note }}</p>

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
  padding: 1.25rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.escrow-card.is-settled {
  border-color: var(--success-border);
  background: var(--success-bg);
}

.escrow-card.is-frozen {
  border-color: var(--danger-border);
  background: var(--danger-bg);
}

.escrow-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.escrow-title-row {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.escrow-title {
  font-weight: 700;
  font-size: 0.96rem;
  color: var(--text-primary);
}

.escrow-tx {
  font-size: 0.8rem;
  color: var(--text-muted);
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
  font-size: 0.88rem;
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
  font-size: 0.94rem;
  font-weight: 600;
}

.breakdown-total strong {
  font-size: 1.25rem;
  color: var(--brand-primary);
}

.escrow-note {
  margin: 0;
  font-size: 0.86rem;
  line-height: var(--leading-body);
  color: var(--text-secondary);
}

.escrow-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.9rem;
}
</style>
