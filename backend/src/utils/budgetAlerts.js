const mongoose = require("mongoose");
const Budget = require("../models/Budget");
const Expense = require("../models/Expense");
const Notification = require("../models/Notification");
const SavingsPlan = require("../models/SavingsPlan");
const { calcSummary, monthSpend } = require("./savings");

// Lowest to highest. "over" means spent is MORE than the budget.
const LEVELS = [
  { key: "50", title: "50% of budget used" },
  { key: "75", title: "75% of budget used" },
  { key: "90", title: "90% of budget used" },
  { key: "100", title: "Budget fully used" },
  { key: "over", title: "Over budget!" }
];

const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");

// Which levels have been reached for this spent / budget amount
const reachedLevels = (spent, budget) => {
  if (!budget || budget <= 0) return [];
  const pct = (spent / budget) * 100;
  const keys = [];
  if (pct >= 50) keys.push("50");
  if (pct >= 75) keys.push("75");
  if (pct >= 90) keys.push("90");
  if (pct >= 100) keys.push("100");
  if (spent > budget) keys.push("over");
  return keys;
};

const buildMessage = (key, spent, budget) => {
  const left = Math.max(budget - spent, 0);
  switch (key) {
    case "50":
      return `You've used half of your monthly budget. ${inr(left)} left.`;
    case "75":
      return `75% of your monthly budget is used. Only ${inr(left)} left, spend carefully.`;
    case "90":
      return `Almost there! Only ${inr(left)} (10%) of your monthly budget is left.`;
    case "100":
      return `You've used your full monthly budget of ${inr(budget)}.`;
    default:
      return `You're over budget by ${inr(spent - budget)}. Spent ${inr(spent)} of ${inr(budget)}.`;
  }
};

const checkSavingsTarget = async (userId) => {
  try {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const budget = await Budget.findOne({ userId, month, year });
    if (!budget || budget.amount <= 0) return null;

    const plan = await SavingsPlan.findOne({ userId });
    if (!plan) return null;

    const { fixedSpent, flexibleSpent, flexibleCategories } = await monthSpend(
      userId,
      plan,
      year,
      month
    );
    const summary = calcSummary({
      budget: budget.amount,
      fixedSpent,
      flexibleSpent,
      flexibleCategories,
      plan
    });

    const key =
      summary.savingsUsed > 0
        ? "savings-used"
        : summary.neededCut > 0
          ? "savings-risk"
          : null;

    const notified = budget.notified || [];
    const hadKey = key ? notified.includes(key) : false;
    const baseNotified = notified.filter((item) => !item.startsWith("savings-"));
    const reached = key ? [...baseNotified, key] : baseNotified;
    if (JSON.stringify(reached.slice().sort()) !== JSON.stringify(notified.slice().sort())) {
      budget.notified = reached;
      await budget.save();
    }

    if (!key) return null;

    const cuts = summary.recommendations
      .map((item) => `${item.category} by ${inr(item.amount)}`)
      .join(", ");

    let title;
    let message;
    if (key === "savings-used") {
      title = "Savings money is being used";
      if (cuts && summary.target > 0) {
        message = `You used ${inr(summary.savingsUsed)} from savings (spent ${inr(summary.totalSpent)} of ${inr(budget.amount)} budget). Reduce ${cuts} to protect ${inr(summary.target)} of savings.`;
      } else if (cuts) {
        message = `You're over budget by ${inr(summary.savingsUsed)} (${inr(summary.totalSpent)} of ${inr(budget.amount)}). Reduce ${cuts} to bring spending back within budget.`;
      } else {
        message = `Your expenses exceeded the monthly budget by ${inr(summary.savingsUsed)}, so ${inr(summary.savingsUsed)} may be taken from savings.`;
      }
    } else {
      title = "Your savings target is at risk";
      message = cuts
        ? `Flexible spending is ${inr(summary.flexibleSpent)} (${inr(summary.neededCut)} over your ${inr(summary.spendableFlexible)} flexible limit). Reduce ${cuts} to reach your ${inr(summary.target)} savings target.`
        : `This month, flexible spending has exceeded the amount allowed for your ${inr(summary.target)} savings target.`;
    }

    const latest = await Notification.findOne({
      userId,
      month,
      year,
      level: key
    }).sort({ createdAt: -1 });

    if (latest && latest.message === message) return null;

    if (hadKey && latest && !latest.read) {
      await Notification.deleteOne({ _id: latest._id });
    }

    return await Notification.create({
      userId,
      level: key,
      title,
      message,
      month,
      year
    });
  } catch (error) {
    console.error("Savings target alert error:", error.message);
    return null;
  }
};

// Re-calculates this month's budget usage for one user and creates a
// notification ONLY when a new level is crossed. Never throws.
// Returns the new notification (or null when nothing new happened).
const checkBudget = async (userId) => {
  try {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const budget = await Budget.findOne({ userId, month, year });
    if (!budget || !budget.amount) return null;

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);

    const [agg] = await Expense.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(String(userId)),
          date: { $gte: start, $lt: end }
        }
      },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const spent = agg ? agg.total : 0;

    const reached = reachedLevels(spent, budget.amount);
    const alreadySent = budget.notified || [];
    const fresh = reached.filter((k) => !alreadySent.includes(k));

    // Remember what is reached now. Levels no longer reached (budget raised,
    // expense deleted) are dropped so they can fire again later.
    const changed =
      reached.length !== alreadySent.length || reached.some((k) => !alreadySent.includes(k));
    if (changed) {
      budget.notified = reached;
      await budget.save();
    }

    if (!fresh.length) return null;

    // If several levels were crossed at once (40% -> 95%), send only the highest.
    const topKey = fresh[fresh.length - 1];
    const level = LEVELS.find((l) => l.key === topKey);

    return await Notification.create({
      userId,
      level: topKey,
      title: level.title,
      message: buildMessage(topKey, spent, budget.amount),
      month,
      year
    });
  } catch (error) {
    console.error("Budget alert error:", error.message);
    return null;
  }
};

module.exports = { checkBudget, checkSavingsTarget, reachedLevels };