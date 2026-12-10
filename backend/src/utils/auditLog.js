const AuditLog = require("../models/AuditLog");

const recordAuditLog = async (req, { action, entityType, entityId, entityName, details }) => {
  const isAdmin = req.admin && req.admin.id;
  const actor = isAdmin ? req.admin : req.user;

  if (!actor || !actor.id) {
    throw new Error("Cannot record audit log without an authenticated actor");
  }

  await AuditLog.create({
    actorId: actor.id,
    actorName: actor.email || actor.username,
    actorRole: isAdmin ? "admin" : "user",
    action,
    entityType,
    entityId,
    entityName,
    details
  });
};

module.exports = recordAuditLog;
