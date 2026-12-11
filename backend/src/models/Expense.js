const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },

    amount: {
      type: Number,
      required: true
    },

    description: {
      type: String
    },

    paymentReminderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PaymentReminder"
    },

    date: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

expenseSchema.index({ paymentReminderId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Expense", expenseSchema);