<script setup>
import { computed } from "vue";

const props = defineProps({
  status: {
    type: String,
    default: "",
  },
  tone: {
    type: String,
    default: "",
    validator: (v) =>
      ["", "brand", "escrow", "success", "warning", "danger", "neutral"].includes(v),
  },
  label: {
    type: String,
    default: "",
  },
  mono: {
    type: Boolean,
    default: true,
  },
});

const STATUS_TONE_MAP = {
  PENDING: "escrow",
  HELD: "escrow",
  DELIVERED_15M: "escrow",
  DELIVERED_PENDING_CONFIRMATION: "escrow",
  SEU_VERIFIED: "escrow",
  ACCEPTED: "brand",
  IN_TRANSIT: "brand",
  PICKED_UP: "success",
  COMPLETED: "success",
  RELEASED: "success",
  RESOLVED: "success",
  OPEN_STALL: "success",
  OPEN: "success",
  SOLD_OUT_90S: "warning",
  PROMPT_90S: "warning",
  DISPUTE_OPEN: "warning",
  FROZEN: "danger",
  DISPUTED: "danger",
  FROZEN_DISPUTE: "danger",
  CANCELLED: "danger",
  REFUNDED: "neutral",
  SOLD_OUT: "danger",
};

const resolvedTone = computed(() => {
  if (props.tone) return props.tone;
  const key = props.status.trim().toUpperCase();
  return STATUS_TONE_MAP[key] || "neutral";
});

const displayText = computed(() => props.label || props.status);
</script>

<template>
  <span class="seu-badge" :class="[`seu-badge-${resolvedTone}`, { mono }]">
    <slot>{{ displayText }}</slot>
  </span>
</template>
