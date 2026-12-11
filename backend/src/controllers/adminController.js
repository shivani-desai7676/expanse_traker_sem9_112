const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");
const User = require("../models/User");
const Expense = require("../models/Expense");
const { createCaptcha, verifyCaptcha } = require("../utils/captcha");
const mongoose = require("mongoose");
const Budget = require("../models/Budget");
const AuditLog = require("../models/AuditLog");
const SavingsPlan = require("../models/SavingsPlan");
const Category = require("../models/Category");
const PaymentReminder = require("../models/PaymentReminder");

// ================= GET CAPTCHA =================
const getCaptcha = (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(createCaptcha());
};

// ================= ADMIN REGISTER =================
const adminRegister = async (req, res) => {
  try {
    const { username, password, secretCode, captchaId, captcha } = req.body;

    if (!username || !password || !secretCode || !captcha) {
      return res.status(400).json({
        message: "Username, password, admin secret code and CAPTCHA are required"
      });
    }

    if (!process.env.ADMIN_SECRET_CODE || secretCode !== process.env.ADMIN_SECRET_CODE) {
      return res.status(403).json({ message: "Invalid admin secret code" });
    }

    if (!verifyCaptcha(captchaId, captcha)) {
      return res.status(400).json({ message: "Invalid or expired CAPTCHA" });
    }

    const name = String(username).trim().toLowerCase();
    if (name.length < 3) {
      return res.status(400).json({ message: "Username must be at least 3 characters" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    if (await Admin.findOne({ username: name })) {
      return res.status(409).json({ message: "Admin username already exists" });
    }

    const hash = await bcrypt.hash(password, 10);
    await Admin.create({ username: name, password: hash });

    res.status(201).json({ message: "Admin account created. You can sign in now." });
  } catch (error) {
    console.error("Admin Register Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= ADMIN LOGIN =================
const adminLogin = async (req, res) => {
  try {
    const { username, password, captchaId, captcha } = req.body;

    if (!username || !password || !captcha) {
      return res.status(400).json({
        message: "Username, password and CAPTCHA are required"
      });
    }

    // 1) Check captcha first
    if (!verifyCaptcha(captchaId, captcha)) {
      return res.status(400).json({
        message: "Invalid or expired CAPTCHA"
      });
    }

    // 2) Find admin
    const admin = await Admin.findOne({
      username: String(username).trim().toLowerCase()
    });

    if (!admin) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // 3) Check password
    const ok = await bcrypt.compare(password, admin.password);
    if (!ok) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // 4) Token with role = admin
    const token = jwt.sign(
      { id: admin._id, username: admin.username, role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.status(200).json({
      message: "Admin login successful",
      token,
      admin: { id: admin._id, username: admin.username }
    });
  } catch (error) {
    console.error("Admin Login Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= DASHBOARD STATS =================
const getStats = async (req, res) => {
  try {
    const now = new Date();
    const firstTrendMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const trendEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const [totalUsers, totalExpenses, sum, recentUsers, monthlyExpenses, monthlyNewUsers] = await Promise.all([
      User.countDocuments(),
      Expense.countDocuments(),
      Expense.aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]),
      User.find().select("name email createdAt").sort({ createdAt: -1 }).limit(5),
      Expense.aggregate([
        { $match: { date: { $gte: firstTrendMonth, $lt: trendEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$date", timezone: "UTC" } },
            amount: { $sum: "$amount" }
          }
        }
      ]),
      User.aggregate([
        { $match: { createdAt: { $gte: firstTrendMonth, $lt: trendEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } },
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    const expenseByMonth = Object.fromEntries(monthlyExpenses.map((month) => [month._id, month.amount]));
    const usersByMonth = Object.fromEntries(monthlyNewUsers.map((month) => [month._id, month.count]));
    const monthlyTrends = [];
    for (let offset = 0; offset < 6; offset += 1) {
      const month = new Date(Date.UTC(firstTrendMonth.getUTCFullYear(), firstTrendMonth.getUTCMonth() + offset, 1));
      const key = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;
      monthlyTrends.push({
        year: month.getUTCFullYear(),
        month: month.getUTCMonth() + 1,
        expenseAmount: expenseByMonth[key] || 0,
        newUsers: usersByMonth[key] || 0
      });
    }

    res.json({
      totalUsers,
      totalExpenses,
      totalAmount: sum[0]?.total || 0,
      recentUsers,
      monthlyTrends
    });
  } catch (error) {
    console.error("Admin Stats Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= RECENT ACTIVITY LOG =================
const getActivityLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(logs);
  } catch (error) {
    console.error("Admin Activity Logs Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= ALL USERS' PAYMENT REMINDERS =================
const getPaymentReminders = async (req, res) => {
  try {
    const reminders = await PaymentReminder.find({})
      .populate("userId", "name email")
      .sort({ dueDate: 1 })
      .lean();

    res.json(reminders);
  } catch (error) {
    console.error("Admin Payment Reminders Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= ALL USERS WITH ONLINE / OFFLINE STATUS + SPENDING =================
// A user counts as "online" only if they have not logged out AND the app
// pinged the server in the last 3 minutes (so closed tabs show as offline).
const ONLINE_WINDOW_MS = 3 * 60 * 1000;

const getUsers = async (req, res) => {
  try {
    const today = new Date();
    const mStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const mEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    const [users, totals, budgets, monthSpend] = await Promise.all([
      User.find()
        .select("name email createdAt isOnline lastLoginAt lastLogoutAt lastSeenAt")
        .sort({ createdAt: -1 }),
      Expense.aggregate([
        { $group: { _id: "$userId", total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]),
      Budget.find({ month: today.getMonth() + 1, year: today.getFullYear() }),
      Expense.aggregate([
        { $match: { date: { $gte: mStart, $lt: mEnd } } },
        { $group: { _id: "$userId", total: { $sum: "$amount" } } }
      ])
    ]);

    const budgetOf = {};
    budgets.forEach((b) => { budgetOf[String(b.userId)] = b.amount; });
    const monthOf = {};
    monthSpend.forEach((m) => { monthOf[String(m._id)] = m.total; });

    const spend = {};
    totals.forEach((t) => { spend[String(t._id)] = t; });

    const now = Date.now();
    const list = users.map((u) => {
      const online =
        u.isOnline && u.lastSeenAt && now - new Date(u.lastSeenAt).getTime() < ONLINE_WINDOW_MS;
      const s = spend[String(u._id)];
      const budgetAmount = budgetOf[String(u._id)] || null;
      const monthSpent = monthOf[String(u._id)] || 0;
      return {
        _id: u._id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
        status: online ? "online" : "offline",
        lastLoginAt: u.lastLoginAt,
        lastLogoutAt: u.lastLogoutAt,
        lastSeenAt: u.lastSeenAt,
        totalSpent: s ? s.total : 0,
        expenseCount: s ? s.count : 0,
        // this month's budget numbers (null = no budget set)
        budgetAmount,
        monthSpent,
        budgetPercent: budgetAmount ? Math.round((monthSpent / budgetAmount) * 100) : null
      };
    });

    res.json({
      total: list.length,
      online: list.filter((u) => u.status === "online").length,
      offline: list.filter((u) => u.status === "offline").length,
      users: list
    });
  } catch (error) {
    console.error("Admin Users Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= ONE USER'S EXPENSES (total + month-wise + budget) =================
const getUserExpenses = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const user = await User.findById(id).select(
      "name email isOnline lastLoginAt lastLogoutAt lastSeenAt"
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    const userView = user.toObject();
    userView.status =
      user.isOnline &&
      user.lastSeenAt &&
      Date.now() - new Date(user.lastSeenAt).getTime() < ONLINE_WINDOW_MS
        ? "online"
        : "offline";

    const [expenses, plan, categoryLogs, categories, activityLogs] = await Promise.all([
      Expense.find({ userId: id })
        .populate("category", "name")
        .sort({ date: -1 }),
      SavingsPlan.findOne({ userId: id }).populate("fixedCategories", "name"),
      AuditLog.find({
        actorId: id,
        actorRole: "user",
        entityType: "category"
      }).sort({ createdAt: -1 }),
      Category.find({}).sort({ name: 1 }),
      AuditLog.find({
        actorId: id,
        actorRole: "user"
      }).sort({ createdAt: -1 }).limit(100).lean()
    ]);

    const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

    // ----- month-wise summary (spent + budget for every month) -----
    const budgets = await Budget.find({ userId: id });
    const monthMap = {};
    const slot = (y, m) => {
      const k = `${y}-${m}`;
      if (!monthMap[k]) monthMap[k] = { key: k, year: y, month: m, spent: 0, count: 0, budget: null };
      return monthMap[k];
    };
    expenses.forEach((e) => {
      const d = new Date(e.date);
      const row = slot(d.getFullYear(), d.getMonth() + 1);
      row.spent += e.amount;
      row.count += 1;
    });
    budgets.forEach((b) => { slot(b.year, b.month).budget = b.amount; });

    const months = Object.values(monthMap)
      .sort((a, b) => b.year - a.year || b.month - a.month)
      .map((r) => ({
        ...r,
        percent: r.budget ? Math.round((r.spent / r.budget) * 100) : null,
        difference: r.budget ? r.spent - r.budget : null // + = over budget, - = left
      }));

    // ----- category totals -----
    const byCat = {};
    expenses.forEach((e) => {
      const name = e.category?.name || "Uncategorized";
      byCat[name] = (byCat[name] || 0) + e.amount;
    });
    const byCategory = Object.entries(byCat)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);

    const fixedCategories = (plan?.fixedCategories || [])
      .map((category) => category.name)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    const fixedIds = new Set(
      (plan?.fixedCategories || []).map((category) => String(category._id))
    );
    const categoryTypes = categories.map((category) => ({
      name: category.name,
      type: fixedIds.has(String(category._id)) ? "Fixed" : "Flexible"
    }));

    const activeAddedCategories = new Map();
    for (const log of categoryLogs) {
      const name = log.details?.name || log.entityName;
      if (!name) continue;
      const key = name.trim().toLowerCase();
      if (!activeAddedCategories.has(key)) {
        activeAddedCategories.set(key, log.action === "delete" ? null : name);
      }
    }
    const addedCategories = Array.from(activeAddedCategories.values()).filter(Boolean);

    res.json({
      user: userView,
      totalAmount,
      count: expenses.length,
      months,
      byCategory,
      fixedCategories,
      categoryTypes,
      addedCategories,
      activityLogs,
      expenses: expenses.map((e) => ({
        _id: e._id,
        category: e.category?.name || "Uncategorized",
        amount: e.amount,
        description: e.description,
        date: e.date
      }))
    });
  } catch (error) {
    console.error("Admin User Expenses Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getCaptcha,
  adminLogin,
  adminRegister,
  getStats,
  getUsers,
  getUserExpenses,
  getActivityLogs,
  getPaymentReminders
};