const mongoose = require("mongoose");

// One savings plan per student
const savingsPlanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    // Optional monthly income / pocket money (only used for "savings rate")
    income: { type: Number, default: 0, min: 0 },

    // Savings target: a % of the flexible allowance, or a fixed rupee amount
    targetType: { type: String, enum: ["percent", "amount"], default: "percent" },
    targetValue: { type: Number, default: 20, min: 0 },

    // Categories THIS student marked as compulsory (fixed) expenses
    fixedCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],

    // Last month we already sent a "you saved X" notification for, e.g. "2026-10"
    lastReportMonth: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("SavingsPlan", savingsPlanSchema);