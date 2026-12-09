import { createRouter, createWebHistory } from "vue-router";

import HomePage from "@/components/HomePage.vue";
import RestaurantList from "@/components/RestaurantList.vue";
import RestaurantMenu from "@/components/RestaurantMenu.vue";
import Balance from "@/components/Balance.vue";
import ClientOrderList from "@/components/ClientOrderList.vue";
import ClientOrderItem from "@/components/ClientOrderItem.vue";
import DeliveryAvailableOrder from "@/components/DeliveryAvailableOrder.vue";
import DeliveryCurrentOrder from "@/components/DeliveryCurrentOrder.vue";
import AdminDashboard from "@/components/AdminDashboard.vue";
import NotFound from "@/components/NotFound.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "HomePage",
      component: HomePage,
    },
    {
      path: "/restaurants",
      name: "RestaurantList",
      component: RestaurantList,
    },
    {
      path: "/restaurants/:id",
      name: "RestaurantMenu",
      component: RestaurantMenu,
      props: true,
    },
    {
      path: "/orders",
      name: "ClientOrderList",
      component: ClientOrderList,
    },
    {
      path: "/orders/:id",
      name: "ClientOrderItem",
      component: ClientOrderItem,
      props: true,
    },
    {
      path: "/delivery/available",
      name: "DeliveryAvailableOrder",
      component: DeliveryAvailableOrder,
    },
    {
      path: "/delivery/current",
      name: "DeliveryCurrentOrder",
      component: DeliveryCurrentOrder,
    },
    {
      path: "/balance",
      name: "Balance",
      component: Balance,
    },
    {
      path: "/admin",
      name: "AdminDashboard",
      component: AdminDashboard,
    },
    {
      path: "/:pathMatch(.*)*",
      name: "NotFound",
      component: NotFound,
    },
  ],
});

export default router;
