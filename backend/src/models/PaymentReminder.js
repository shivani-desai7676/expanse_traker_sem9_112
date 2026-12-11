const mongoose = require("mongoose");

const paymentReminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 0.01 },
    dueDate: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["pending", "paid"], default: "pending" },
    snoozedUntil: { type: Date, default: null },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Expense",
      default: null
    }
  },
  { timestamps: true }
);

paymentReminderSchema.index({ userId: 1, dueDate: 1 });

module.exports = mongoose.model("PaymentReminder", paymentReminderSchema);
