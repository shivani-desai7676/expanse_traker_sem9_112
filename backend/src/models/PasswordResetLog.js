const mongoose = require("mongoose");

// One row per forgot-password step/attempt. Passwords are NEVER stored here.
const passwordResetLogSchema = new mongoose.Schema(
  {
    email: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, default: null },
    step: { type: String, enum: ["verify-email", "reset-password"], required: true },
    status: { type: String, enum: ["success", "failed"], required: true },
    reason: { type: String, default: "" },
    ip: { type: String, default: "" }
  },
  { timestamps: true }
);

passwordResetLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("PasswordResetLog", passwordResetLogSchema);