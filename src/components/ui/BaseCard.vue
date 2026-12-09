<script setup>
defineProps({
  variant: {
    type: String,
    default: "surface",
    validator: (v) => ["surface", "elevated", "escrow", "warning", "danger"].includes(v),
  },
  tag: {
    type: String,
    default: "section",
  },
});
</script>

<template>
  <component :is="tag" class="base-card" :class="`is-${variant}`">
    <div v-if="$slots.header" class="base-card-header">
      <slot name="header" />
    </div>
    <div class="base-card-body">
      <slot />
    </div>
    <div v-if="$slots.footer" class="base-card-footer">
      <slot name="footer" />
    </div>
  </component>
</template>

<style scoped>
.base-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: var(--card-pad);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: var(--card-gap);
}

.base-card.is-elevated {
  background: var(--bg-elevated);
}

.base-card.is-escrow {
  background: var(--escrow-bg);
  border-color: var(--escrow-border);
}

.base-card.is-warning {
  background: var(--warning-bg);
  border-color: var(--warning-border);
}

.base-card.is-danger {
  background: var(--danger-bg);
  border-color: var(--danger-border);
}

.base-card-header {
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--border-color);
}

.base-card-body {
  display: flex;
  flex-direction: column;
  gap: var(--card-gap);
  flex: 1;
}

.base-card-footer {
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-color);
}
</style>
