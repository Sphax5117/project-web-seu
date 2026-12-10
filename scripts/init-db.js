import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function initDatabase() {
  const config = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    charset: "utf8mb4",
    multipleStatements: true,
  };

  console.log(`Connecting to MySQL at ${config.host}:${config.port} as '${config.user}'...`);
  const connection = await mysql.createConnection(config);

  try {
    const schemaSql = fs.readFileSync(path.join(rootDir, "database", "schema.sql"), "utf8");
    const rawSeedSql = fs.readFileSync(path.join(rootDir, "database", "seed.sql"), "utf8");
    const demoHash = hashPassword("seu2026");
    const seedSql = rawSeedSql.replaceAll("{{DEMO_PASSWORD_HASH}}", demoHash);

    console.log("Applying database/schema.sql...");
    await connection.query(schemaSql);

    console.log("Seeding database/seed.sql (demo password: seu2026)...");
    await connection.query(seedSql);

    const dbName = process.env.DB_NAME || "seu_campus_delivery";
    const [tables] = await connection.query(`SHOW TABLES FROM \`${dbName}\``);
    console.log(`Database '${dbName}' initialized cleanly with ${tables.length} tables.`);
  } finally {
    await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error("Failed to initialize MySQL database:", err.message);
  process.exit(1);
});
