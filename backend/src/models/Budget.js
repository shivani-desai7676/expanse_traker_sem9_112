const mongoose = require("mongoose");

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },

    year: {
      type: Number,
      required: true,
    },

       amount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Alert levels already sent this month ("50","75","90","100","over")
    notified: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// One budget per user per month
budgetSchema.index(
  {
    userId: 1,
    month: 1,
    year: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model("Budget", budgetSchema);
