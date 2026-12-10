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
    default: false,
  },
});

const STATUS_LABEL_MAP = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  PICKED_UP: "Picked up",
  IN_TRANSIT: "On the way",
  DELIVERED_PENDING_CONFIRMATION: "Delivered",
  DELIVERED_15M: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  SOLD_OUT_90S: "Sold out",
  SOLD_OUT: "Sold out",
  DISPUTED: "Disputed",
  DISPUTE_OPEN: "Disputed",
  FROZEN_DISPUTE: "Frozen",
  FROZEN: "Frozen",
  HELD: "In escrow",
  RELEASED: "Released",
  REFUNDED: "Refunded",
  OPEN: "Open",
  OPEN_STALL: "Open",
  RESOLVED: "Resolved",
  SEU_VERIFIED: "Verified",
  PROMPT_90S: "90s prompt",
  AUTO_CANCEL: "Auto-cancel",
  ORDERING_STUDENT: "Buyer",
  BUYER: "Buyer",
  RUNNER: "Runner",
  ADMIN: "Admin",
};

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

const displayText = computed(() => {
  if (props.label) return props.label;
  const key = props.status.trim().toUpperCase();
  if (STATUS_LABEL_MAP[key]) return STATUS_LABEL_MAP[key];
  if (!props.status) return "";
  const words = props.status.trim().toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
});
</script>

<template>
  <span class="seu-badge" :class="[`seu-badge-${resolvedTone}`, { mono }]">
    <slot>{{ displayText }}</slot>
  </span>
</template>
