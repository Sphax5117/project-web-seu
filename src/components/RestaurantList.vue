<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";
import { cleanStallName } from "@/utils/format";

const route = useRoute();
const areaFilter = ref("All");
const searchQuery = ref(String(route.query.q || ""));
const sortBy = ref("recommended");
const stalls = ref([]);
const loading = ref(true);
const errorMsg = ref("");

const areas = ["All", "Taoyuan", "Meiyuan", "Juyuan"];

const filteredStalls = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = stalls.value.filter((stall) => {
    const matchesArea = areaFilter.value === "All" || stall.campusArea === areaFilter.value;
    const matchesQuery =
      !q ||
      stall.stallName.toLowerCase().includes(q) ||
      stall.cuisineTag.toLowerCase().includes(q) ||
      stall.canteenName.toLowerCase().includes(q) ||
      stall.sampleItems.some((item) => item.name.toLowerCase().includes(q));
    return matchesArea && matchesQuery;
  });

  if (sortBy.value === "eta") {
    return [...list].sort((a, b) => a.estimatedTotalMinutes - b.estimatedTotalMinutes);
  }
  if (sortBy.value === "rating") {
    return [...list].sort((a, b) => b.rating - a.rating);
  }
  return list;
});

async function loadCanteens() {
  loading.value = true;
  errorMsg.value = "";
  try {
    const data = await apiRequest("/canteens");
    stalls.value = data.stalls || [];
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.query.q,
  (nextQ) => {
    if (typeof nextQ === "string") searchQuery.value = nextQ;
  }
);

onMounted(loadCanteens);
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader title="Canteens" />

      <div class="filter-bar">
        <div class="seu-segmented" role="tablist" aria-label="Filter by campus canteen area">
          <button
            v-for="area in areas"
            :key="area"
            type="button"
            :class="{ active: areaFilter === area }"
            @click="areaFilter = area"
          >
            {{ area }}
          </button>
        </div>

        <div class="filter-controls">
          <input
            v-model="searchQuery"
            class="seu-input search-input"
            type="search"
            placeholder="Search stalls or dishes..."
          />
          <select v-model="sortBy" class="seu-select sort-select" aria-label="Sort stalls">
            <option value="recommended">Recommended</option>
            <option value="eta">Fastest</option>
            <option value="rating">Top rated</option>
          </select>
        </div>
      </div>

      <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>
      <p v-else-if="loading" class="seu-muted">Loading canteens...</p>

      <div v-else-if="!filteredStalls.length" class="seu-card">
        <p class="seu-muted" style="margin: 0">
          No stalls matched "{{ searchQuery }}".
        </p>
      </div>

      <div v-else class="seu-grid-2">
        <router-link
          v-for="stall in filteredStalls"
          :key="stall.stallId"
          :to="{ name: 'RestaurantMenu', params: { id: stall.stallId } }"
          class="stall-card"
        >
          <div class="stall-banner">
            <img :src="stall.imageUrl" :alt="cleanStallName(stall.stallName)" class="stall-art" />
          </div>

          <div class="stall-content">
            <div class="seu-between">
              <h2 class="stall-title">{{ cleanStallName(stall.stallName) }}</h2>
              <StatusBadge v-if="!stall.isOpen" status="SOLD_OUT" label="Closed" />
            </div>

            <p class="seu-muted" style="margin: 0; font-size: 0.92rem">
              {{ stall.canteenName }} · {{ stall.cuisineTag }}
            </p>

            <div class="stall-footer">
              <span class="seu-muted" style="font-size: 0.85rem">
                ~{{ stall.estimatedTotalMinutes }} min · ★ {{ stall.rating.toFixed(1) }} · {{ stall.openHours }}
              </span>
            </div>
          </div>
        </router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.filter-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  flex: 1 1 360px;
  justify-content: flex-end;
}

.search-input {
  max-width: 280px;
}

.sort-select {
  max-width: 185px;
}

.stall-card {
  text-decoration: none;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.stall-card:hover {
  transform: translateY(-2px);
  border-color: var(--brand-primary);
  box-shadow: var(--shadow-elevated);
}

.stall-banner {
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-color);
}

.stall-art {
  width: 100%;
  height: 180px;
  object-fit: cover;
  display: block;
}

.stall-content {
  padding: 1.5rem 1.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
}

.stall-title {
  font-size: 1.28rem;
  margin: 0;
  color: var(--text-primary);
}

.stall-footer {
  margin-top: auto;
  padding-top: 0.75rem;
}
</style>
