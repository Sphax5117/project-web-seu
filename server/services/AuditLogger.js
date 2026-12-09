import crypto from "node:crypto";

/**
 * AuditLogger (UML Control Class)
 * Separated from OrderController and DisputeController for SRP & reusability.
 */
export const AuditLogger = {
  async logEvent(connOrPool, entityType, entityId, eventAction, details = "") {
    const logId = `log-${crypto.randomUUID().slice(0, 8)}`;
    await connOrPool.query(
      `INSERT INTO sys_audit_log (log_id, entity_type, entity_id, event_action, details)
       VALUES (?, ?, ?, ?, ?)`,
      [logId, entityType, String(entityId), eventAction, details]
    );
    return logId;
  },
};
