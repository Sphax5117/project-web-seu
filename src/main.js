import { createApp } from "vue";
import App from "./App.vue";
import router from "./router/index.js";
import { initAuth } from "./stores/auth";
import "./style.css";

initAuth();

const app = createApp(App);
app.use(router);
app.mount("#app");
