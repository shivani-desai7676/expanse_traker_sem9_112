const Budget = require("../models/Budget");
const { checkBudget, checkSavingsTarget } = require("../utils/budgetAlerts");

// ==========================================
// SET / UPDATE MONTHLY BUDGET
// ==========================================
const setBudget = async (req, res) => {
  try {
    const { amount, month, year } = req.body;

    if (amount === undefined || amount === null) {
      return res.status(400).json({
        message: "Budget amount is required",
      });
    }

    if (Number(amount) <= 0) {
      return res.status(400).json({
        message: "Budget must be greater than 0",
      });
    }

    const currentDate = new Date();

    const selectedMonth =
      month || currentDate.getMonth() + 1;

    const selectedYear =
      year || currentDate.getFullYear();

    const budget = await Budget.findOneAndUpdate(
      {
        userId: req.user.id,
        month: selectedMonth,
        year: selectedYear,
      },
      {
        userId: req.user.id,
        month: selectedMonth,
        year: selectedYear,
        amount: Number(amount),
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    // CHECK BUDGET LEVELS (50 / 75 / 90 / 100 / over)
    const budgetAlert = await checkBudget(req.user.id);
    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.status(200).json({
      message: "Budget saved successfully",
      budget,
      budgetAlert,
      savingsAlert,
    });
  } catch (error) {
    console.error("Set Budget Error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};


// ==========================================
// GET CURRENT MONTH BUDGET
// ==========================================
const getBudget = async (req, res) => {
  try {
    const currentDate = new Date();

    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();

    const budget = await Budget.findOne({
      userId: req.user.id,
      month,
      year,
    });

    res.status(200).json({
      budget,
    });
  } catch (error) {
    console.error("Get Budget Error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};


// ==========================================
// DELETE CURRENT MONTH BUDGET
// ==========================================
const deleteBudget = async (req, res) => {
  try {
    const currentDate = new Date();

    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();

    const budget = await Budget.findOneAndDelete({
      userId: req.user.id,
      month,
      year,
    });

    if (!budget) {
      return res.status(404).json({
        message: "Budget not found",
      });
    }

    res.status(200).json({
      message: "Budget deleted successfully",
    });
  } catch (error) {
    console.error("Delete Budget Error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};


module.exports = {
  setBudget,
  getBudget,
  deleteBudget,
};