<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { PageHeader, StatusBadge } from "@/components/ui";
import { apiRequest } from "@/services/api";

const route = useRoute();
const areaFilter = ref("All");
const searchQuery = ref(String(route.query.q || ""));
const sortBy = ref("recommended"); // 'recommended' | 'eta' | 'rating'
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
      <PageHeader
        eyebrow="JIULONGHU CANTEENS · MODULE 1"
        title="Browse Open Canteen Stalls"
        subtitle="Explore verified canteen windows across Taoyuan, Meiyuan, and Juyuan. Click any window to customize your mains, sides, and drinks."
      >
        <template #actions>
          <router-link :to="{ name: 'ClientOrderList' }" class="seu-btn seu-btn-secondary">
            My Orders →
          </router-link>
        </template>
      </PageHeader>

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
            <option value="eta">Fastest ETA</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      <p v-if="errorMsg" class="seu-muted" style="color: var(--danger-fg)">{{ errorMsg }}</p>
      <p v-else-if="loading" class="seu-muted">Loading open Jiulonghu canteens...</p>

      <div v-else-if="!filteredStalls.length" class="seu-card">
        <p class="seu-muted" style="margin: 0">
          No canteen stalls matched "{{ searchQuery }}". Clear your filter to browse all 6 Jiulonghu windows.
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
            <img :src="stall.imageUrl" :alt="stall.stallName" class="stall-art" />
            <div class="stall-badges">
              <StatusBadge :status="stall.isOpen ? 'OPEN' : 'SOLD_OUT'" :label="stall.isOpen ? 'Open Now' : 'Closed'" />
              <span class="mono eta-chip">ETA {{ stall.estimatedTotalMinutes }}m</span>
            </div>
          </div>

          <div class="stall-content">
            <div class="seu-between">
              <span class="seu-eyebrow" style="margin-bottom: 0">{{ stall.canteenName }}</span>
              <span class="mono rating-badge">★ {{ stall.rating.toFixed(2) }} · {{ stall.monthlyOrders }}+</span>
            </div>

            <h2 class="stall-title">{{ stall.stallName }}</h2>
            <p class="seu-muted" style="margin: 0; font-size: 0.9rem">
              {{ stall.cuisineTag }} · {{ stall.canteenLocation }} · Hours {{ stall.openHours }}
            </p>

            <div class="sample-pills">
              <span v-for="item in stall.sampleItems" :key="item.itemId" class="dish-pill">
                {{ item.name }} <strong class="mono">¥{{ item.price.toFixed(2) }}</strong>
              </span>
            </div>

            <div class="stall-footer">
              <span class="mono seu-muted" style="font-size: 0.82rem">
                {{ stall.itemCount }} dishes · ¥3.00 delivery fee
              </span>
              <span class="seu-btn seu-btn-primary seu-btn-sm">Explore Menu →</span>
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
  position: relative;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-color);
}

.stall-art {
  width: 100%;
  height: 170px;
  object-fit: cover;
  display: block;
}

.stall-badges {
  position: absolute;
  left: 1rem;
  right: 1rem;
  bottom: 0.85rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.eta-chip {
  background: var(--bg-surface);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-pill);
  padding: 0.28rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.stall-content {
  padding: 1.5rem 1.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex: 1;
}

.stall-title {
  font-size: 1.32rem;
  margin: 0;
  color: var(--text-primary);
}

.rating-badge {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--warning-fg);
  background: var(--warning-bg);
  border: 1px solid var(--warning-border);
  padding: 0.2rem 0.55rem;
  border-radius: var(--radius-pill);
}

.sample-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.25rem;
}

.dish-pill {
  font-size: 0.8rem;
  color: var(--text-secondary);
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.3rem 0.6rem;
}

.stall-footer {
  margin-top: auto;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
</style>
