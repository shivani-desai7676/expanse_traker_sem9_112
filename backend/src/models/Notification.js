const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // "50", "75", "90", "100" or "over"
    level: {
      type: String,
      required: true
    },

    title: { type: String, required: true },
    message: { type: String, required: true },

    read: { type: Boolean, default: false },

    month: Number,
    year: Number
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);