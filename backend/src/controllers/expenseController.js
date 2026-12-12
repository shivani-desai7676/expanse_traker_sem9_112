const Expense = require("../models/Expense");
const Category = require("../models/Category");
const { checkBudget, checkSavingsTarget } = require("../utils/budgetAlerts");
const recordAuditLog = require("../utils/auditLog");

const expenseDetails = (expense, categoryName) => ({
  category: categoryName,
  amount: expense.amount,
  description: expense.description || ""
});

// ==========================================
// ADD EXPENSE
// ==========================================
const addExpense = async (req, res) => {
  try {
    const {
      category,
      amount,
      description,
      date
    } = req.body;

    // CHECK REQUIRED FIELDS
    if (!category || amount === undefined || amount === null) {
      return res.status(400).json({
        message: "Please fill all required fields"
      });
    }

    // CHECK AMOUNT
    if (Number(amount) <= 0) {
      return res.status(400).json({
        message: "Amount must be greater than 0"
      });
    }

    const expenseDate = date === undefined ? new Date() : new Date(date);
    if (Number.isNaN(expenseDate.getTime())) {
      return res.status(400).json({
        message: "Please provide a valid expense date and time"
      });
    }

    // CHECK CATEGORY
    const categoryExists = await Category.findOne({
      _id: category,
      $or: [
        { userId: req.user.id },
        { isDefault: true }
      ]
    });

    if (!categoryExists) {
      return res.status(400).json({
        message: "Invalid category"
      });
    }

    // CREATE EXPENSE
    const expense = await Expense.create({
      userId: req.user.id,
      category: category,
      amount: Number(amount),
      description: description || "",
      date: expenseDate
    });

    // POPULATE CATEGORY NAME
    const result = await Expense.findById(expense._id)
      .populate("category", "name");

    await recordAuditLog(req, {
      action: "create",
      entityType: "expense",
      entityId: expense._id,
      entityName: result.category?.name || "Expense",
      details: expenseDetails(expense, result.category?.name || "Uncategorized")
    });

    // CHECK BUDGET LEVELS (50 / 75 / 90 / 100 / over)
    const budgetAlert = await checkBudget(req.user.id);

    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.status(201).json({
      message: "Expense added successfully",
      expense: result,
      budgetAlert,
      savingsAlert
    });

  } catch (error) {
    console.error("Add Expense Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// GET EXPENSES
// ==========================================
const getExpenses = async (req, res) => {
  try {

    const expenses = await Expense.find({
      userId: req.user.id
    })
      .populate("category", "name")
      .sort({
        date: -1
      });

    res.status(200).json(expenses);

  } catch (error) {

    console.error("Get Expenses Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// UPDATE EXPENSE
// ==========================================
const updateExpense = async (req, res) => {
  try {

    const { category, amount, description, date } = req.body;

    // FIND EXPENSE
    const expense = await Expense.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    const oldCategory = await Category.findById(expense.category).select("name");
    const before = expenseDetails(expense, oldCategory?.name || "Uncategorized");

    // UPDATE CATEGORY
    if (category) {

      const categoryExists = await Category.findOne({
        _id: category,
        $or: [
          { userId: req.user.id },
          { isDefault: true }
        ]
      });

      if (!categoryExists) {
        return res.status(400).json({
          message: "Invalid category"
        });
      }

      expense.category = category;
    }

    // UPDATE AMOUNT
    if (amount !== undefined && amount !== null) {

      if (Number(amount) <= 0) {
        return res.status(400).json({
          message: "Amount must be greater than 0"
        });
      }

      expense.amount = Number(amount);
    }

    // UPDATE DESCRIPTION
    if (description !== undefined) {
      expense.description = description;
    }

    if (date !== undefined) {
      const expenseDate = new Date(date);
      if (Number.isNaN(expenseDate.getTime())) {
        return res.status(400).json({
          message: "Please provide a valid expense date and time"
        });
      }

      expense.date = expenseDate;
    }

    await expense.save();

    // POPULATE CATEGORY
    const result = await Expense.findById(expense._id)
      .populate("category", "name");

    await recordAuditLog(req, {
      action: "update",
      entityType: "expense",
      entityId: expense._id,
      entityName: result.category?.name || "Expense",
      details: {
        before,
        after: expenseDetails(expense, result.category?.name || "Uncategorized")
      }
    });

    // CHECK BUDGET AND SAVINGS LEVELS
    const budgetAlert = await checkBudget(req.user.id);
    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.status(200).json({
      message: "Expense updated successfully",
      expense: result,
      budgetAlert,
      savingsAlert
    });

  } catch (error) {

    console.error("Update Expense Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// DELETE EXPENSE
// ==========================================
const deleteExpense = async (req, res) => {
  try {

    const expense = await Expense.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    const category = await Category.findById(expense.category).select("name");
    const details = expenseDetails(expense, category?.name || "Uncategorized");

    await Expense.findByIdAndDelete(req.params.id);

    await recordAuditLog(req, {
      action: "delete",
      entityType: "expense",
      entityId: expense._id,
      entityName: category?.name || "Expense",
      details
    });

    // RE-CHECK BUDGET (lets lower levels fire again later)
    const budgetAlert = await checkBudget(req.user.id);
    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.status(200).json({
      message: "Expense deleted successfully",
      budgetAlert,
      savingsAlert
    });

  } catch (error) {

    console.error("Delete Expense Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================
module.exports = {
  addExpense,
  getExpenses,
  updateExpense,
  deleteExpense
};