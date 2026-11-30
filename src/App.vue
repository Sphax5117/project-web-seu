<script setup></script>

<template>
  <main>
    <nav>
      <router-link id="home" class="nav-button" to="/"><button type="button">HomePage</button></router-link>
      <router-link id="restaurants" class="nav-button" to="/restaurantList"><button type="button">RestaurantList</button></router-link>
      <router-link id="restaurantID" class="nav-button" to="/restaurantList/1"><button type="button">TO Restaurant ID 1</button></router-link>
      <router-link id="balance" class="nav-button" to="/balance"><button type="button">Balance</button></router-link>
      <router-link id="order" class="nav-button" to="/order"><button type="button">ClientOrders</button></router-link>
      <router-link id="orderItem" class="nav-button" to="/order/1"><button type="button">TO Order ID 1</button></router-link>
    </nav>
    <router-view v-slot="slotProps">
      <component
        v-bind:is="slotProps.Component"
      />
    </router-view>
  </main>
</template>

<style scoped></style>
