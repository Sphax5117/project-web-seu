<script setup></script>

<template>
  <main>
    <nav>
      <router-link id="home" class="nav-button" :to="{ name: 'HomePage' }">
        <button type="button">HomePage</button>
      </router-link>
      <router-link id="restaurants" class="nav-button" :to="{ name: 'RestaurantList' }">
        <button type="button">RestaurantList</button>
      </router-link>
      <router-link id="restaurant-menu" class="nav-button" :to="{ name: 'RestaurantMenu', params: { id: 1 } }">
        <button type="button">Restaurant Menu #1</button>
      </router-link>
      <router-link id="orders" class="nav-button" :to="{ name: 'ClientOrderList' }">
        <button type="button">ClientOrders</button>
      </router-link>
      <router-link id="order-item" class="nav-button" :to="{ name: 'ClientOrderItem', params: { id: 1 } }">
        <button type="button">ClientOrder #1</button>
      </router-link>
      <router-link id="delivery-available" class="nav-button" :to="{ name: 'DeliveryAvailableOrder' }">
        <button type="button">DeliveryAvailable</button>
      </router-link>
      <router-link id="delivery-current" class="nav-button" :to="{ name: 'DeliveryCurrentOrder' }">
        <button type="button">DeliveryCurrent</button>
      </router-link>
      <router-link id="balance" class="nav-button" :to="{ name: 'Balance' }">
        <button type="button">Balance</button>
      </router-link>
    </nav>
    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>
  </main>
</template>

<style scoped></style>
