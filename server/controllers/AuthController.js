import crypto from "node:crypto";
import { pool } from "../config/db.js";
import { hashPassword, signToken, verifyPassword } from "../middleware/auth.js";
import { AuditLogger } from "../services/AuditLogger.js";

function sanitizeUser(row) {
  return {
    userId: row.user_id,
    seuId: row.seu_id,
    realName: row.real_name,
    pseudonym: row.pseudonym,
    role: row.role,
    isVerified: Boolean(row.is_verified),
    balance: Number(row.balance),
    defaultDropOffPref: row.default_drop_off_pref,
    runnerRating: Number(row.runner_rating),
    isAvailable: Boolean(row.is_available),
  };
}

export const AuthController = {
  async login(req, res, next) {
    try {
      const { seuId, password } = req.body || {};
      if (!seuId || !password) {
        return res.status(400).json({ error: "SEU ID and password are required." });
      }
      const [rows] = await pool.query(
        "SELECT * FROM sys_campus_user WHERE seu_id = ? LIMIT 1",
        [String(seuId).trim()]
      );
      if (!rows.length || !verifyPassword(password, rows[0].password_hash)) {
        return res.status(401).json({ error: "Invalid SEU ID or password." });
      }
      const user = sanitizeUser(rows[0]);
      const token = signToken(rows[0]);
      return res.json({ token, user });
    } catch (err) {
      return next(err);
    }
  },

  async register(req, res, next) {
    try {
      const { seuId, password, realName, pseudonym, role } = req.body || {};
      if (!seuId || !password || !realName || !pseudonym) {
        return res.status(400).json({ error: "All fields are required to register." });
      }
      const allowedRole = ["ORDERING_STUDENT", "RUNNER"].includes(role)
        ? role
        : "ORDERING_STUDENT";

      const [existing] = await pool.query(
        "SELECT user_id FROM sys_campus_user WHERE seu_id = ?",
        [String(seuId).trim()]
      );
      if (existing.length) {
        return res.status(409).json({ error: "This SEU ID is already registered." });
      }

      const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
      const pwdHash = hashPassword(password);
      await pool.query(
        `INSERT INTO sys_campus_user
         (user_id, seu_id, password_hash, real_name, pseudonym, role, is_verified, balance)
         VALUES (?, ?, ?, ?, ?, ?, FALSE, 100.00)`,
        [userId, String(seuId).trim(), pwdHash, realName.trim(), pseudonym.trim(), allowedRole]
      );
      await AuditLogger.logEvent(
        pool,
        "USER",
        userId,
        "USER_REGISTERED",
        `Registered SEU account ${seuId} (${allowedRole}), awaiting Admin verification.`
      );

      const [rows] = await pool.query("SELECT * FROM sys_campus_user WHERE user_id = ?", [userId]);
      const user = sanitizeUser(rows[0]);
      const token = signToken(rows[0]);
      return res.status(201).json({ token, user });
    } catch (err) {
      return next(err);
    }
  },

  async me(req, res) {
    return res.json({ user: sanitizeUser(req.user) });
  },

  async demoAccounts(_req, res, next) {
    try {
      const [rows] = await pool.query(
        `SELECT user_id, seu_id, pseudonym, role, is_verified, balance
         FROM sys_campus_user
         ORDER BY FIELD(role, 'ORDERING_STUDENT', 'RUNNER', 'ADMIN'), is_verified DESC, seu_id ASC`
      );
      return res.json({
        accounts: rows.map((r) => ({
          userId: r.user_id,
          seuId: r.seu_id,
          pseudonym: r.pseudonym,
          role: r.role,
          isVerified: Boolean(r.is_verified),
          balance: Number(r.balance),
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  async listUsers(_req, res, next) {
    try {
      const [rows] = await pool.query(
        `SELECT user_id, seu_id, real_name, pseudonym, role, is_verified, balance, runner_rating, created_at
         FROM sys_campus_user
         ORDER BY is_verified ASC, created_at DESC`
      );
      return res.json({
        users: rows.map((r) => ({
          ...sanitizeUser(r),
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  },

  async verifyUser(req, res, next) {
    try {
      const { userId } = req.params;
      const [result] = await pool.query(
        "UPDATE sys_campus_user SET is_verified = TRUE WHERE user_id = ?",
        [userId]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "User not found." });
      }
      await AuditLogger.logEvent(
        pool,
        "USER",
        userId,
        "ADMIN_VERIFY_USER",
        `Admin ${req.user.seu_id} verified user ${userId}.`
      );
      return res.json({ ok: true, userId, isVerified: true });
    } catch (err) {
      return next(err);
    }
  },
};
