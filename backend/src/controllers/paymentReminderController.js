const mongoose = require("mongoose");
const PaymentReminder = require("../models/PaymentReminder");
const Notification = require("../models/Notification");
const Expense = require("../models/Expense");
const Category = require("../models/Category");
const recordAuditLog = require("../utils/auditLog");
const { checkBudget, checkSavingsTarget } = require("../utils/budgetAlerts");

const getPaymentReminders = async (req, res) => {
  try {
    const reminders = await PaymentReminder.find({ userId: req.user.id }).sort({ dueDate: 1 });
    res.json({ reminders });
  } catch (error) {
    console.error("Get Payment Reminders Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const createPaymentReminder = async (req, res) => {
  try {
    const { title, amount, dueDate, notes } = req.body;
    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const numericAmount = Number(amount);
    const parsedDueDate = new Date(dueDate);

    if (!cleanTitle || cleanTitle.length > 100) {
      return res.status(400).json({ message: "Enter a payment name of up to 100 characters" });
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: "Enter an amount greater than 0" });
    }
    if (!dueDate || Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({ message: "Enter a valid payment due date and time" });
    }
    if (typeof notes === "string" && notes.length > 500) {
      return res.status(400).json({ message: "Notes must be 500 characters or fewer" });
    }

    const reminder = await PaymentReminder.create({
      userId: req.user.id,
      title: cleanTitle,
      amount: numericAmount,
      dueDate: parsedDueDate,
      notes: typeof notes === "string" ? notes.trim() : ""
    });

    res.status(201).json({ reminder });
  } catch (error) {
    console.error("Create Payment Reminder Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updatePaymentReminder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid payment reminder" });
    }

    const reminder = await PaymentReminder.findOne({
      _id: req.params.id,
      userId: req.user.id,
      status: "pending"
    });
    if (!reminder) {
      return res.status(404).json({ message: "Pending payment reminder not found" });
    }

    let alertsChanged = false;
    if (req.body.title !== undefined) {
      const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
      if (!title || title.length > 100) {
        return res.status(400).json({ message: "Enter a payment name of up to 100 characters" });
      }
      alertsChanged = alertsChanged || title !== reminder.title;
      reminder.title = title;
    }
    if (req.body.amount !== undefined) {
      const amount = Number(req.body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ message: "Enter an amount greater than 0" });
      }
      alertsChanged = alertsChanged || amount !== reminder.amount;
      reminder.amount = amount;
    }
    if (req.body.dueDate !== undefined) {
      const dueDate = new Date(req.body.dueDate);
      if (Number.isNaN(dueDate.getTime())) {
        return res.status(400).json({ message: "Enter a valid payment due date and time" });
      }
      const dueDateChanged = dueDate.getTime() !== reminder.dueDate.getTime();
      alertsChanged = alertsChanged || dueDateChanged;
      if (dueDateChanged) reminder.snoozedUntil = null;
      reminder.dueDate = dueDate;
    }
    if (req.body.notes !== undefined) {
      if (typeof req.body.notes !== "string" || req.body.notes.length > 500) {
        return res.status(400).json({ message: "Notes must be 500 characters or fewer" });
      }
      reminder.notes = req.body.notes.trim();
    }

    await reminder.save();
    if (alertsChanged) {
      await Notification.deleteMany({
        userId: req.user.id,
        $or: [
          { paymentReminderId: reminder._id },
          { reminderId: reminder._id }
        ]
      });
    }

    res.json({ reminder });
  } catch (error) {
    console.error("Update Payment Reminder Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const markPaymentReminderPaid = async (req, res) => {
  try {
    const { category } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid payment reminder" });
    }
    if (!mongoose.Types.ObjectId.isValid(category)) {
      return res.status(400).json({ message: "Select a valid expense category" });
    }

    const reminder = await PaymentReminder.findOne({
      _id: req.params.id,
      userId: req.user.id
    });
    if (!reminder) {
      return res.status(404).json({ message: "Payment reminder not found" });
    }
    if (reminder.status !== "pending") {
      return res.status(409).json({ message: "This payment reminder has already been paid" });
    }

    const categoryExists = await Category.findOne({
      _id: category,
      $or: [
        { userId: req.user.id },
        { isDefault: true }
      ]
    }).select("name");
    if (!categoryExists) {
      return res.status(400).json({ message: "Select a valid expense category" });
    }

    let expense;
    let expenseCreated = false;
    try {
      expense = await Expense.create({
        userId: req.user.id,
        category,
        amount: reminder.amount,
        description: `Payment reminder: ${reminder.title}`,
        date: new Date(),
        paymentReminderId: reminder._id
      });
      expenseCreated = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      expense = await Expense.findOne({ paymentReminderId: reminder._id });
      if (!expense) throw error;
    }

    let paidReminder = await PaymentReminder.findOneAndUpdate(
      { _id: reminder._id, userId: req.user.id, status: "pending" },
      { status: "paid", expenseId: expense._id },
      { new: true, runValidators: true }
    );

    if (!paidReminder) {
      paidReminder = await PaymentReminder.findOne({
        _id: reminder._id,
        userId: req.user.id
      });
      if (
        !paidReminder ||
        paidReminder.status !== "paid" ||
        String(paidReminder.expenseId) !== String(expense._id)
      ) {
        return res.status(409).json({ message: "Unable to mark this payment as paid" });
      }
    }

    const expenseResult = await Expense.findById(expense._id).populate("category", "name");
    if (expenseCreated) {
      await recordAuditLog(req, {
        action: "create",
        entityType: "expense",
        entityId: expense._id,
        entityName: categoryExists.name,
        details: {
          category: categoryExists.name,
          amount: expense.amount,
          description: expense.description
        }
      });
    }

    await Notification.updateOne(
      {
        userId: req.user.id,
        $or: [
          { paymentReminderId: reminder._id },
          { reminderId: reminder._id }
        ]
      },
      { read: true }
    );

    const budgetAlert = await checkBudget(req.user.id);
    const savingsAlert = await checkSavingsTarget(req.user.id);

    res.json({
      message: "Payment marked as paid and added to expenses",
      reminder: paidReminder,
      expense: expenseResult,
      budgetAlert,
      savingsAlert
    });
  } catch (error) {
    console.error("Mark Payment Reminder Paid Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const deletePaymentReminder = async (req, res) => {
  try {
    const reminder = await PaymentReminder.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!reminder) {
      return res.status(404).json({ message: "Payment reminder not found" });
    }

    await Notification.deleteMany({
      userId: req.user.id,
      $or: [
        { paymentReminderId: reminder._id },
        { reminderId: reminder._id }
      ]
    });
    res.json({ message: "Payment reminder deleted" });
  } catch (error) {
    console.error("Delete Payment Reminder Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getPaymentReminders,
  createPaymentReminder,
  updatePaymentReminder,
  markPaymentReminderPaid,
  deletePaymentReminder
};
