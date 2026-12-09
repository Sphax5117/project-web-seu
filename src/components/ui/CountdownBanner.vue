<script setup>
import { computed } from "vue";
import StatusBadge from "./StatusBadge.vue";

const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: "",
  },
  secondsLeft: {
    type: Number,
    required: true,
  },
  totalSeconds: {
    type: Number,
    default: 90,
  },
  urgent: {
    type: Boolean,
    default: true,
  },
  tag: {
    type: String,
    default: "SYSTEM TIMER",
  },
});

const formattedTime = computed(() => {
  const safe = Math.max(0, Math.floor(props.secondsLeft));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
});

const progressPercent = computed(() => {
  if (props.totalSeconds <= 0) return 0;
  return Math.max(0, Math.min(100, (props.secondsLeft / props.totalSeconds) * 100));
});
</script>

<template>
  <div class="countdown-banner" :class="{ 'is-urgent': urgent }">
    <div class="countdown-top">
      <div class="countdown-copy">
        <StatusBadge :status="tag" :tone="urgent ? 'warning' : 'escrow'" />
        <h4 class="countdown-title">{{ title }}</h4>
        <p v-if="description" class="countdown-desc">{{ description }}</p>
      </div>
      <div class="countdown-clock mono" :class="{ 'is-urgent': urgent }">
        {{ formattedTime }}
      </div>
    </div>

    <div class="progress-track" role="progressbar" :aria-valuenow="secondsLeft" :aria-valuemax="totalSeconds">
      <div class="progress-fill" :style="{ width: `${progressPercent}%` }"></div>
    </div>

    <div v-if="$slots.actions" class="countdown-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.countdown-banner {
  padding: 1.25rem 1.4rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.countdown-banner.is-urgent {
  background: var(--warning-bg);
  border-color: var(--warning-border);
}

.countdown-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.25rem;
}

.countdown-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}

.countdown-title {
  margin: 0.15rem 0 0;
  font-size: 1.05rem;
  line-height: var(--leading-snug);
}

.countdown-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: var(--leading-body);
  color: var(--text-secondary);
}

.countdown-clock {
  font-size: 1.55rem;
  font-weight: 700;
  padding: 0.45rem 0.9rem;
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  flex-shrink: 0;
}

.countdown-clock.is-urgent {
  color: var(--warning-fg);
  border-color: var(--warning-border);
}

.progress-track {
  height: 9px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid var(--border-color);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--brand-primary);
  transition: width 0.3s linear;
}

.countdown-banner.is-urgent .progress-fill {
  background: var(--brand-accent);
}

.countdown-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
}
</style>
