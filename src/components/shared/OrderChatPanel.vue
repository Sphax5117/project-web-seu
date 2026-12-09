<script setup>
import { nextTick, ref, watch } from "vue";
import { apiRequest } from "@/services/api";
import { authState } from "@/stores/auth";

const props = defineProps({
  orderId: { type: String, required: true },
  buyerPseudonym: { type: String, default: "Buyer" },
  runnerPseudonym: { type: String, default: "Runner" },
  isActive: { type: Boolean, default: false },
  messages: { type: Array, default: () => [] },
});

const emit = defineEmits(["message-sent"]);

const draft = ref("");
const sending = ref(false);
const errorMsg = ref("");
const threadEl = ref(null);

function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

watch(
  () => props.messages.length,
  async () => {
    await nextTick();
    if (threadEl.value) {
      threadEl.value.scrollTop = threadEl.value.scrollHeight;
    }
  },
  { immediate: true }
);

async function send() {
  const content = draft.value.trim();
  if (!content || !props.isActive || sending.value) return;
  sending.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest(`/orders/${props.orderId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
    draft.value = "";
    emit("message-sent", data.message);
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="chat-panel">
    <div class="chat-header">
      <div class="seu-row" style="gap: 0.55rem">
        <span class="live-dot" :class="{ 'is-closed': !isActive }" aria-hidden="true"></span>
        <span class="chat-title">
          Anonymous Chat ·
          <span class="mono">{{ buyerPseudonym }}</span> ↔
          <span class="mono">{{ runnerPseudonym || "Awaiting Runner" }}</span>
        </span>
      </div>
      <span class="mono chat-state">{{ isActive ? "LIVE" : "CLOSED" }}</span>
    </div>

    <div ref="threadEl" class="chat-thread">
      <p v-if="!messages.length" class="seu-muted" style="margin: auto 0; text-align: center">
        No messages yet. Coordinate lobby shelf or dorm door drop-off without sharing phone numbers.
      </p>
      <div
        v-for="msg in messages"
        :key="msg.messageId"
        class="chat-bubble"
        :class="msg.senderPseudonym === authState.user?.pseudonym ? 'is-self' : 'is-peer'"
      >
        <div class="chat-meta">
          <span class="mono">{{ msg.senderPseudonym }}</span>
          <span class="mono">{{ formatTime(msg.sentAt) }}</span>
        </div>
        <p>{{ msg.content }}</p>
      </div>
    </div>

    <p v-if="errorMsg" class="chat-error">{{ errorMsg }}</p>

    <form v-if="isActive" class="chat-compose" @submit.prevent="send">
      <input
        v-model="draft"
        class="seu-input"
        type="text"
        placeholder="Message anonymously (phone & WeChat masked)..."
      />
      <button type="submit" class="seu-btn seu-btn-primary" :disabled="sending || !draft.trim()">
        Send
      </button>
    </form>
    <div v-else class="chat-closed-note">
      Anonymous chat automatically closes when the order is settled or before a runner accepts.
    </div>
  </div>
</template>

<style scoped>
.chat-panel {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-primary);
}

.live-dot {
  width: 9px;
  height: 9px;
  border-radius: var(--radius-pill);
  background: var(--success-fg);
  box-shadow: 0 0 0 3px var(--success-bg);
  flex-shrink: 0;
}

.live-dot.is-closed {
  background: var(--text-muted);
  box-shadow: none;
}

.chat-state {
  font-size: 0.72rem;
  color: var(--text-muted);
}

.chat-thread {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  max-height: 260px;
  min-height: 150px;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.chat-bubble {
  padding: 0.75rem 1rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  background: var(--bg-surface);
  max-width: 88%;
}

.chat-bubble.is-self {
  align-self: flex-end;
  background: var(--escrow-bg);
  border-color: var(--escrow-border);
}

.chat-bubble.is-peer {
  align-self: flex-start;
}

.chat-bubble p {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
  color: var(--text-primary);
}

.chat-meta {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.74rem;
  color: var(--text-muted);
}

.chat-compose {
  display: flex;
  gap: 0.7rem;
}

.chat-closed-note {
  font-size: 0.84rem;
  color: var(--text-muted);
  text-align: center;
  padding: 0.4rem 0;
}

.chat-error {
  margin: 0;
  font-size: 0.84rem;
  color: var(--danger-fg);
}
</style>
