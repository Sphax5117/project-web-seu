<script setup>
import { computed, ref } from "vue";
import { uploadPhoto } from "@/services/api";

const props = defineProps({
  modelValue: { type: String, default: "" },
  kind: {
    type: String,
    default: "receipt", // 'receipt' | 'dropoff' | 'dispute'
  },
  label: { type: String, default: "Upload Proof Photo" },
});

const emit = defineEmits(["update:modelValue"]);

const uploading = ref(false);
const errorMsg = ref("");
const fileInput = ref(null);

const sampleMap = {
  receipt: "/demo-photos/sample-receipt.jpg",
  dropoff: "/demo-photos/sample-dropoff.jpg",
  dispute: "/demo-photos/sample-dispute.jpg",
};

const sampleUrl = computed(() => sampleMap[props.kind] || sampleMap.receipt);

async function onFileSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  uploading.value = true;
  errorMsg.value = "";
  try {
    const url = await uploadPhoto(file);
    emit("update:modelValue", url);
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    uploading.value = false;
  }
}

function useSamplePhoto() {
  errorMsg.value = "";
  emit("update:modelValue", sampleUrl.value);
}
</script>

<template>
  <div class="uploader-box">
    <div class="seu-between">
      <span class="seu-label">{{ label }}</span>
      <button type="button" class="seu-btn seu-btn-ghost seu-btn-sm" @click="useSamplePhoto">
        Use Sample Campus Photo
      </button>
    </div>

    <div class="seu-btn-row">
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        class="file-hidden"
        @change="onFileSelected"
      />
      <button
        type="button"
        class="seu-btn seu-btn-secondary seu-btn-sm"
        :disabled="uploading"
        @click="fileInput?.click()"
      >
        {{ uploading ? "Uploading..." : modelValue ? "Replace Photo" : "Choose Image File" }}
      </button>
      <span v-if="modelValue" class="mono url-tag">Attached: {{ modelValue }}</span>
    </div>

    <p v-if="errorMsg" class="upload-error">{{ errorMsg }}</p>

    <div v-if="modelValue" class="preview-frame">
      <img :src="modelValue" :alt="label" class="preview-img" />
    </div>
  </div>
</template>

<style scoped>
.uploader-box {
  background: var(--bg-elevated);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.file-hidden {
  display: none;
}

.url-tag {
  font-size: 0.78rem;
  color: var(--brand-primary);
  word-break: break-all;
}

.upload-error {
  margin: 0;
  font-size: 0.84rem;
  color: var(--danger-fg);
}

.preview-frame {
  border-radius: var(--radius-sm);
  overflow: hidden;
  border: 1px solid var(--border-color);
  background: var(--bg-surface);
  max-height: 220px;
}

.preview-img {
  width: 100%;
  max-height: 220px;
  object-fit: contain;
  display: block;
}
</style>
