import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { Server as SocketIOServer } from "socket.io";
import { env } from "./config/env.js";
import { uploadDir } from "./middleware/upload.js";
import apiRouter, { getLanUrls } from "./routes/api.js";
import { socketHub } from "./services/SocketHub.js";
import { systemTimer } from "./services/SystemTimer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
  },
});

socketHub.init(io);

app.use(cors({ origin: true }));
app.use(express.json({ limit: "2mb" }));

// Static proof uploads & built SPA (if npm run build has been run)
app.use("/uploads", express.static(uploadDir));
app.use("/api", apiRouter);

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

// Global JSON error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error("[Server Error]", err);
  }
  res.status(status).json({ error: err.message || "Internal server error." });
});

server.listen(env.port, "0.0.0.0", async () => {
  console.log(`\n=============================================================`);
  console.log(` SEU Campus Food Delivery Platform — Server Ready`);
  console.log(` Local:   http://localhost:${env.port}`);
  for (const net of getLanUrls()) {
    console.log(` LAN (${net.interface}): ${net.apiUrl}  (Vite dev: ${net.devUrl})`);
  }
  console.log(`=============================================================\n`);
  await systemTimer.restoreActiveTimers();
});
