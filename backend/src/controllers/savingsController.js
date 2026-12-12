const mongoose = require("mongoose");
const Category = require("../models/Category");
const SavingsPlan = require("../models/SavingsPlan");
const SavingsGoal = require("../models/SavingsGoal");
const Notification = require("../models/Notification");
const { getSavingsSummary } = require("../utils/savings");
const { checkSavingsTarget } = require("../utils/budgetAlerts");

// GET /api/savings/summary
const getSummary = async (req, res) => {
  try {
    const { summary, plan } = await getSavingsSummary(req.user.id);
    res.json({
      summary,
      plan: {
        income: plan.income,
        targetType: plan.targetType,
        targetValue: plan.targetValue
      }
    });
  } catch (error) {
    console.error("Savings Summary Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/savings/plan  -> plan + which categories are marked fixed
const getPlan = async (req, res) => {
  try {
    let plan = await SavingsPlan.findOne({ userId: req.user.id });
    if (!plan) plan = await SavingsPlan.create({ userId: req.user.id });
    res.json({ plan });
  } catch (error) {
    console.error("Get Plan Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/savings/plan  { income, targetType, targetValue }
const savePlan = async (req, res) => {
  try {
    const { income, targetType, targetValue } = req.body;

    if (!["percent", "amount"].includes(targetType)) {
      return res.status(400).json({ message: "Target type must be percent or amount" });
    }
    const value = Number(targetValue);
    if (Number.isNaN(value) || value < 0) {
      return res.status(400).json({ message: "Enter a valid savings target" });
    }
    if (targetType === "percent" && value > 100) {
      return res.status(400).json({ message: "Percent cannot be more than 100" });
    }
    const inc = Number(income || 0);
    if (Number.isNaN(inc) || inc < 0) {
      return res.status(400).json({ message: "Enter a valid income" });
    }

    const plan = await SavingsPlan.findOneAndUpdate(
      { userId: req.user.id },
      { income: inc, targetType, targetValue: value },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.json({ message: "Savings plan saved", plan, savingsAlert });
  } catch (error) {
    console.error("Save Plan Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/savings/fixed/:categoryId  -> toggle "compulsory" for this student
const toggleFixed = async (req, res) => {
  try {
    const { categoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({ message: "Invalid category" });
    }

    const category = await Category.findOne({
      _id: categoryId,
      $or: [
        { userId: req.user.id },
        { isDefault: true }
      ]
    });
    if (!category) {
      return res.status(400).json({ message: "Invalid category" });
    }

    let plan = await SavingsPlan.findOne({ userId: req.user.id });
    if (!plan) plan = await SavingsPlan.create({ userId: req.user.id });

    const has = plan.fixedCategories.some((id) => String(id) === categoryId);
    if (has) {
      plan.fixedCategories = plan.fixedCategories.filter((id) => String(id) !== categoryId);
    } else {
      plan.fixedCategories.push(categoryId);
    }
    await plan.save();

    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.json({ fixedCategories: plan.fixedCategories.map(String), savingsAlert });
  } catch (error) {
    console.error("Toggle Fixed Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- goals ----------

// How much to save per month to reach the goal by its deadline
const withSuggestion = (g) => {
  const goal = g.toObject();
  const left = Math.max(goal.targetAmount - goal.savedAmount, 0);
  goal.left = left;
  goal.completed = left === 0;
  goal.monthlyNeeded = null;

  if (goal.deadline && left > 0) {
    const now = new Date();
    const d = new Date(goal.deadline);
    const months = (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()) + 1;
    goal.monthsLeft = Math.max(months, 1);
    goal.monthlyNeeded = Math.ceil(left / goal.monthsLeft);
  }
  return goal;
};

// GET /api/savings/goals
const getGoals = async (req, res) => {
  try {
    const goals = await SavingsGoal.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ goals: goals.map(withSuggestion) });
  } catch (error) {
    console.error("Get Goals Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/savings/goals  { name, targetAmount, deadline? }
const createGoal = async (req, res) => {
  try {
    const { name, targetAmount, deadline } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Goal name is required" });
    }
    if (!targetAmount || Number(targetAmount) <= 0) {
      return res.status(400).json({ message: "Target amount must be greater than 0" });
    }

    const goal = await SavingsGoal.create({
      userId: req.user.id,
      name: String(name).trim(),
      targetAmount: Number(targetAmount),
      deadline: deadline ? new Date(deadline) : null
    });

    res.status(201).json({ message: "Goal created", goal: withSuggestion(goal) });
  } catch (error) {
    console.error("Create Goal Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/savings/goals/:id/add  { amount }
const addToGoal = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Enter an amount greater than 0" });
    }

    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) return res.status(404).json({ message: "Goal not found" });

    const wasDone = goal.savedAmount >= goal.targetAmount;
    goal.savedAmount += amount;
    await goal.save();

    // Goal just completed -> notify
    if (!wasDone && goal.savedAmount >= goal.targetAmount) {
      await Notification.create({
        userId: req.user.id,
        level: "goal",
        title: "Goal reached! 🎉",
        message: `You reached your "${goal.name}" goal of ₹${goal.targetAmount.toLocaleString("en-IN")}.`
      });
    }

    res.json({ message: "Money added to goal", goal: withSuggestion(goal) });
  } catch (error) {
    console.error("Add To Goal Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/savings/goals/:id
const deleteGoal = async (req, res) => {
  try {
    const goal = await SavingsGoal.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!goal) return res.status(404).json({ message: "Goal not found" });
    res.json({ message: "Goal deleted" });
  } catch (error) {
    console.error("Delete Goal Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getSummary,
  getPlan,
  savePlan,
  toggleFixed,
  getGoals,
  createGoal,
  addToGoal,
  deleteGoal
};