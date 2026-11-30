import { createRouter, createWebHistory } from "vue-router";

import RestaurantList from "@/components/RestaurantList.vue";
import Balance from "@/components/Balance.vue";
import RestaurantMenu from "@/components/RestaurantMenu.vue";
import OrderItem from "@/components/OrderItem.vue";
import ClientOrders from "@/components/ClientOrders.vue";
import NotFound from "@/components/NotFound.vue";
import HomePage from "@/components/HomePage.vue";


const Router = createRouter({
    history: createWebHistory(),
    routes: [
        {
            path: '/',
            name: 'HomePage',
            component: HomePage,
        },
        {
            path: '/restaurantList',
            name: 'Restaurants',
            component: RestaurantList,
        },
        {
            path: '/restaurantList/:id',
            name: 'RestaurantMenu',
            component: RestaurantMenu,
            props: true
        },
        {
            path: '/balance',
            name: 'Balance',
            component: Balance
        },
        {
            path: '/order',
            name: 'ClientOrders',
            component: ClientOrders,
            props: true
        },
        {
            path: '/order/:id',
            name: 'orderItem',
            component: OrderItem,
            props: true
        },
        {
            path: '/:pathMatch(.*)*',
            name: 'NotFound',
            component: NotFound
        }
    ]
})

export default Router