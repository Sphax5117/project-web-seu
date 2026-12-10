<script setup>
import { PageHeader } from "@/components/ui";
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        title="Page not found"
        subtitle="The page you're looking for doesn't exist."
      >
        <template #actions>
          <router-link :to="{ name: 'HomePage' }" class="seu-btn seu-btn-primary">
            Back to home
          </router-link>
        </template>
      </PageHeader>
    </div>
  </div>
</template>
