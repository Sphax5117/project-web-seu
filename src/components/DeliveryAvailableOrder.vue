<script>
export default {
  name: "AvailableOrders",

  data() {
    return {
      orders: [],          // available orders from the back end
      selectedOrder: null, // order opened in the details window
      error: "",
    };
  },

  mounted() {
    this.loadOrders();
  },

  methods: {
    // Get all the available orders
    async loadOrders() {
      this.error = "";
      try {
        const response = await fetch("/api/orders/available");
        if (!response.ok) throw new Error();
        this.orders = await response.json();
      } catch {
        this.error = "Could not load the orders.";
      }
    },

    openOrder(order) {
      this.selectedOrder = order;
    },

    closeOrder() {
      this.selectedOrder = null;
    },

    // The courier accepts the order, then goes to the delivery page
    async acceptOrder() {
      const id = this.selectedOrder.id;
      try {
        const response = await fetch("/api/orders/" + id + "/accept", { method: "POST" });
        if (!response.ok) throw new Error();
        this.$router.push({ name: "DeliveryCurrentOrder", query: { id: id } });
      } catch {
        this.error = "This order could not be accepted. It may already be taken.";
        this.closeOrder();
        this.loadOrders();
      }
    },

    // The courier refuses the order: we remove it from his list
    async declineOrder() {
      const id = this.selectedOrder.id;
      this.orders = this.orders.filter((order) => order.id !== id);
      this.closeOrder();
      await fetch("/api/orders/" + id + "/decline", { method: "POST" });
    },

    formatPrice(price) {
      return price.toFixed(2) + " €";
    },
  },
};
</script>

<template>
  <div class="ao">
    <div class="ao-header">
      <h1>Available orders</h1>
      <button class="ao-btn" @click="loadOrders">Refresh</button>
    </div>

    <p v-if="error" class="ao-error">{{ error }}</p>

    <p v-if="orders.length === 0" class="ao-empty">No orders available right now.</p>

    <!-- List of orders -->
    <div v-for="order in orders" :key="order.id" class="ao-card" @click="openOrder(order)">
      <div class="ao-row">
        <strong>Order #{{ order.id }}</strong>
        <span class="ao-fee">+{{ formatPrice(order.deliveryFee) }}</span>
      </div>
      <p> {{ order.canteen.name }}</p>
      <p> {{ order.delivery.address }}</p>
    </div>

    <!-- Details of the selected order -->
    <div v-if="selectedOrder" class="ao-overlay" @click.self="closeOrder">
      <div class="ao-modal">
        <h2>Order #{{ selectedOrder.id }}</h2>

        <h3>Pick up at</h3>
        <p><strong>{{ selectedOrder.canteen.name }}</strong></p>
        <p>{{ selectedOrder.canteen.address }}</p>

        <h3>Deliver to</h3>
        <p><strong>{{ selectedOrder.delivery.address }}</strong></p>
        <p>Customer: {{ selectedOrder.customer.name }}</p>
        <p v-if="selectedOrder.delivery.note">Note: {{ selectedOrder.delivery.note }}</p>

        <h3>Items</h3>
        <div v-for="item in selectedOrder.items" :key="item.name" class="ao-row">
          <span>{{ item.quantity }} × {{ item.name }}</span>
          <span>{{ formatPrice(item.price * item.quantity) }}</span>
        </div>

        <div class="ao-row ao-total">
          <span>Total</span>
          <span>{{ formatPrice(selectedOrder.total) }}</span>
        </div>
        <div class="ao-row">
          <span>Your earning</span>
          <span class="ao-fee">{{ formatPrice(selectedOrder.deliveryFee) }}</span>
        </div>

        <div class="ao-buttons">
          <button class="ao-btn" @click="declineOrder">Decline</button>
          <button class="ao-btn ao-btn-green" @click="acceptOrder">Accept</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
.ao {
  max-width: 600px;
  margin: 0 auto;
  padding: 16px;
  font-family: Arial, sans-serif;
}

.ao-header,
.ao-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ao-card {
  border: 1px solid #ddd;
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 12px;
  cursor: pointer;
}

.ao-card:hover {
  background-color: #f5f5f5;
}

.ao-card p {
  margin: 6px 0;
}

.ao-fee {
  color: #06a85a;
  font-weight: bold;
}

.ao-total {
  margin-top: 12px;
  padding-top: 8px;
  border-top: 1px solid #ddd;
  font-weight: bold;
}

.ao-btn {
  padding: 10px 16px;
  border: 1px solid #ccc;
  border-radius: 8px;
  background-color: white;
  cursor: pointer;
}

.ao-btn-green {
  background-color: #06a85a;
  border-color: #06a85a;
  color: white;
}

.ao-error {
  color: #d92d20;
}

.ao-empty {
  color: #777;
  text-align: center;
}

/* Details window */
.ao-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
}

.ao-modal {
  background-color: white;
  border-radius: 12px;
  padding: 20px;
  width: 90%;
  max-width: 450px;
  max-height: 85vh;
  overflow-y: auto;
}

.ao-modal h3 {
  margin-bottom: 4px;
  color: #777;
  font-size: 14px;
}

.ao-modal p {
  margin: 2px 0;
}

.ao-buttons {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}

.ao-buttons .ao-btn {
  flex: 1;
}
</style>