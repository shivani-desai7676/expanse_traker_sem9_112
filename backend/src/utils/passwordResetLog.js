const PasswordResetLog = require("../models/PasswordResetLog");

// Logging must never break the request, so errors are only printed.
const logPasswordReset = async (req, { email, userId = null, step, status, reason = "" }) => {
  try {
    await PasswordResetLog.create({
      email: String(email || "").slice(0, 200),
      userId,
      step,
      status,
      reason,
      ip: req.ip || ""
    });
  } catch (err) {
    console.error("Password reset log error:", err.message);
  }
};

module.exports = logPasswordReset;