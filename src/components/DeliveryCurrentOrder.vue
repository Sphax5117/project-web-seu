<script>
export default {
  name: "DeliveryCurrentOrder",

  data() {
    return {
      order: null,  // the order being delivered
      copied: false, // true for 2 seconds after copying an address
      error: "",
    };
  },

  mounted() {
    this.loadOrder();
  },

  methods: {
    // Get the order whose id is in the URL: /delivery/current?id=101
    async loadOrder() {
      this.error = "";
      try {
        const id = this.$route.query.id;
        const response = await fetch("/api/orders/" + id);
        if (!response.ok) throw new Error();
        this.order = await response.json();
      } catch {
        this.error = "Could not load the order.";
      }
    },

    // Copy an address so the courier can paste it in his maps app
    async copyAddress(address) {
      await navigator.clipboard.writeText(address);
      this.copied = true;
      setTimeout(() => (this.copied = false), 2000);
    },

    // The courier has the food: the back end tells the customer it's on its way
    async pickUpOrder() {
      try {
        const response = await fetch("/api/orders/" + this.order.id + "/status", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "picked_up" }),
        });
        if (!response.ok) throw new Error();
        this.order.status = "picked_up";
      } catch {
        this.error = "Could not update the order.";
      }
    },

    // The order is delivered: the back end closes it and finalizes the payment
    async completeDelivery() {
      if (!confirm("Did you give the order to the customer?")) return;
      try {
        const response = await fetch("/api/orders/" + this.order.id + "/complete", { method: "POST" });
        if (!response.ok) throw new Error();
        this.order.status = "delivered";
      } catch {
        this.error = "Could not finalize the delivery.";
      }
    },

    goToAvailableOrders() {
      this.$router.push({ name: "DeliveryAvailableOrder" });
    },

    formatPrice(price) {
      return price.toFixed(2) + " €";
    },
  },
};
</script>

<template>
  <div class="dco">
    <p v-if="error" class="dco-error">{{ error }}</p>

    <div v-if="order">
      <h1>Order #{{ order.id }}</h1>

      <!-- Step 1: go to the canteen -->
      <div v-if="order.status === 'accepted'" class="dco-card">
        <p class="dco-step">Step 1 / 2 · Pick up the order</p>
        <h2>{{ order.canteen.name }}</h2>
        <p class="dco-address">{{ order.canteen.address }}</p>
        <button class="dco-btn" @click="copyAddress(order.canteen.address)">
          {{ copied ? "Copied!" : "Copy address" }}
        </button>
        <button class="dco-btn dco-btn-green" @click="pickUpOrder">I picked up the order</button>
      </div>

      <!-- Step 2: deliver to the customer -->
      <div v-else-if="order.status === 'picked_up'" class="dco-card">
        <p class="dco-step">Step 2 / 2 · Deliver to {{ order.customer.name }}</p>
        <h2 class="dco-address">{{ order.delivery.address }}</h2>
        <p v-if="order.delivery.note">Note: {{ order.delivery.note }}</p>
        <button class="dco-btn" @click="copyAddress(order.delivery.address)">
          {{ copied ? "Copied!" : "Copy address" }}
        </button>
        <button class="dco-btn dco-btn-green" @click="completeDelivery">Confirm delivery & payment</button>
      </div>

      <!-- Delivery finished -->
      <div v-else-if="order.status === 'delivered'" class="dco-card">
        <h2>✅ Delivery completed</h2>
        <p>You earned <strong>{{ formatPrice(order.deliveryFee) }}</strong></p>
        <button class="dco-btn dco-btn-green" @click="goToAvailableOrders">See available orders</button>
      </div>

      <!-- Items of the order -->
      <h3>Items</h3>
      <div v-for="item in order.items" :key="item.name" class="dco-row">
        <span>{{ item.quantity }} × {{ item.name }}</span>
        <span>{{ formatPrice(item.price * item.quantity) }}</span>
      </div>
      <div class="dco-row dco-total">
        <span>Total</span>
        <span>{{ formatPrice(order.total) }}</span>
      </div>
    </div>
  </div>
</template>

<style>
.dco {
  max-width: 600px;
  margin: 0 auto;
  padding: 16px;
  font-family: Arial, sans-serif;
}

.dco-card {
  border: 1px solid #ddd;
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 20px;
}

.dco-card h2 {
  margin: 6px 0;
}

.dco-step {
  color: #777;
  font-size: 14px;
  margin: 0;
}

.dco-address {
  font-size: 18px;
}

.dco-btn {
  display: block;
  width: 100%;
  padding: 12px;
  margin-top: 10px;
  border: 1px solid #ccc;
  border-radius: 8px;
  background-color: white;
  font-size: 16px;
  cursor: pointer;
}

.dco-btn-green {
  background-color: #06a85a;
  border-color: #06a85a;
  color: white;
}

.dco-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
}

.dco-total {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #ddd;
  font-weight: bold;
}

.dco-error {
  color: #d92d20;
}
</style>