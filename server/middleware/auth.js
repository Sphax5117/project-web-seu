import crypto from "node:crypto";
import { env } from "../config/env.js";
import { pool } from "../config/db.js";

const TOKEN_TTL_SECONDS = 60 * 60 * 24;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signToken(user) {
  const payload = {
    userId: user.user_id,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", env.authSecret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", env.authSecret)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ error: "Please sign in with an SEU Campus account." });
    }
    const [rows] = await pool.query(
      `SELECT user_id, seu_id, real_name, pseudonym, role, is_verified, balance,
              default_drop_off_pref, runner_rating, is_available
       FROM sys_campus_user WHERE user_id = ?`,
      [payload.userId]
    );
    if (!rows.length) {
      return res.status(401).json({ error: "Account not found." });
    }
    req.user = rows[0];
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid authentication token." });
  }
}

export function requireVerified(req, res, next) {
  if (!req.user?.is_verified) {
    return res.status(403).json({
      error: "Your SEU account is pending admin verification before placing or accepting orders.",
    });
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `This action requires role: ${roles.join(" or ")}.`,
      });
    }
    return next();
  };
}
