const Budget = require("../models/Budget");
const Expense = require("../models/Expense");
const Notification = require("../models/Notification");
const SavingsPlan = require("../models/SavingsPlan");
const proportionalReductions = require("./savingsRecommendations");

const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");

// Pure calculation (no database) so it is easy to test.
//   budget        = this month's budget amount (0 if none)
//   fixedSpent    = spent on compulsory categories
//   flexibleSpent = spent on everything else
const calcSummary = ({ budget, fixedSpent, flexibleSpent, flexibleCategories = [], plan }) => {
  const totalSpent = fixedSpent + flexibleSpent;
  const hasBudget = budget > 0;
  const income = Number(plan.income || 0);
  const usesIncome = income > 0;
  // When monthly income is set, income = spending budget + savings; otherwise savings come from unspent budget.
  const totalPool = usesIncome ? income : budget;

  // Money that is NOT already taken by compulsory expenses
  const flexibleAllowance = hasBudget ? Math.max(totalPool - fixedSpent, 0) : 0;

  // Savings target, taken only from the flexible part
  let target = 0;
  if (hasBudget) {
    target =
      plan.targetType === "amount"
        ? plan.targetValue
        : Math.round((flexibleAllowance * plan.targetValue) / 100);
    target = Math.min(target, flexibleAllowance);
  }

  const spendableFlexible = Math.max(flexibleAllowance - target, 0); // can spend this much and still hit the target
  const flexibleLeft = spendableFlexible - flexibleSpent; // negative = overspent
  const projectedSavings = hasBudget ? Math.max(totalPool - totalSpent, 0) : 0;
  const savingsUsed = hasBudget ? Math.max(totalSpent - budget, 0) : 0;
  const onTrack = hasBudget ? flexibleSpent <= spendableFlexible && savingsUsed === 0 : true;
  const savingsRate =
    income > 0 ? Math.round((projectedSavings / income) * 100) : null;

  const neededCut = hasBudget ? Math.max(flexibleSpent - spendableFlexible, 0) : 0;
  const recommendationAmount = neededCut > 0
    ? neededCut
    : savingsUsed > 0
      ? savingsUsed
      : hasBudget
        ? flexibleSpent * 0.1
        : 0;
  const recommendations = proportionalReductions(flexibleCategories, recommendationAmount);

  return {
    hasBudget,
    usesIncome,
    budget,
    fixedSpent,
    flexibleSpent,
    totalSpent,
    flexibleAllowance,
    target,
    spendableFlexible,
    flexibleLeft,
    projectedSavings,
    onTrack,
    savingsRate,
    neededCut,
    savingsUsed,
    recommendations
  };
};

// Adds up one month of expenses, split into fixed / flexible for this student
const monthSpend = async (userId, plan, year, month) => {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const expenses = await Expense.find({
    userId,
    date: { $gte: start, $lt: end }
  }).populate("category", "name");

  const fixedIds = new Set((plan.fixedCategories || []).map(String));
  let fixedSpent = 0;
  let flexibleSpent = 0;
  const flexibleCategoryMap = new Map();
  expenses.forEach((e) => {
    const categoryId = String(e.category?._id || e.category);
    const amount = Number(e.amount || 0);
    if (fixedIds.has(categoryId)) fixedSpent += amount;
    else {
      flexibleSpent += amount;
      const categoryName = e.category?.name || "Other";
      flexibleCategoryMap.set(
        categoryName,
        (flexibleCategoryMap.get(categoryName) || 0) + amount
      );
    }
  });
  const flexibleCategories = Array.from(flexibleCategoryMap, ([name, amount]) => ({
    name,
    amount
  }));
  return { fixedSpent, flexibleSpent, flexibleCategories };
};

// Once per new month: tell the student how much they saved last month
const monthEndReport = async (userId, plan) => {
  try {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const key = `${prev.getFullYear()}-${prev.getMonth() + 1}`;
    if (plan.lastReportMonth === key) return;

    const prevBudget = await Budget.findOne({
      userId,
      month: prev.getMonth() + 1,
      year: prev.getFullYear()
    });

    if (prevBudget) {
      const { fixedSpent, flexibleSpent, flexibleCategories } = await monthSpend(
        userId, plan, prev.getFullYear(), prev.getMonth() + 1
      );
      const saved = prevBudget.amount - fixedSpent - flexibleSpent;
      const previousSummary = calcSummary({
        budget: prevBudget.amount,
        fixedSpent,
        flexibleSpent,
        flexibleCategories,
        plan
      });

      if (!previousSummary.onTrack && previousSummary.recommendations.length > 0) {
        const cuts = previousSummary.recommendations
          .slice(0, 3)
          .map((item) => `${item.category} by ${inr(item.amount)}`)
          .join(", ");
        await Notification.create({
          userId,
          level: "savings",
          title: "You missed your savings target",
          message: `Last month, reduce flexible spending. Try cutting ${cuts} in the next month.`,
          month: prev.getMonth() + 1,
          year: prev.getFullYear()
        });
      } else if (saved > 0) {
        await Notification.create({
          userId,
          level: "savings",
          title: "You saved money last month!",
          message: `You saved ${inr(saved)} last month. Add it to one of your savings goals?`,
          month: prev.getMonth() + 1,
          year: prev.getFullYear()
        });
      }
    }

    plan.lastReportMonth = key;
    await plan.save();
  } catch (error) {
    console.error("Month-end report error:", error.message);
  }
};

// Everything the Savings page / Dashboard card needs
const getSavingsSummary = async (userId) => {
  let plan = await SavingsPlan.findOne({ userId });
  if (!plan) plan = await SavingsPlan.create({ userId });

  await monthEndReport(userId, plan);

  const now = new Date();
  const budgetDoc = await Budget.findOne({
    userId,
    month: now.getMonth() + 1,
    year: now.getFullYear()
  });

  const { fixedSpent, flexibleSpent, flexibleCategories } = await monthSpend(
    userId, plan, now.getFullYear(), now.getMonth() + 1
  );

  const summary = calcSummary({
    budget: budgetDoc ? budgetDoc.amount : 0,
    fixedSpent,
    flexibleSpent,
    flexibleCategories,
    plan
  });
  return { summary, plan };
};

module.exports = { calcSummary, monthSpend, getSavingsSummary };