<script setup>
import { BaseCard, PageHeader } from "@/components/ui";
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        eyebrow="404 · ROUTE NOT FOUND"
        title="This campus path doesn't exist."
        subtitle="Return to the Jiulonghu Delivery home hub to browse canteens, track orders, or open the runner pool."
      />

      <BaseCard>
        <p class="seu-muted">Check the URL or use the navigation bar above to switch views.</p>
        <template #footer>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Back to Home Hub
          </router-link>
        </template>
      </BaseCard>
    </div>
  </div>
</template>
