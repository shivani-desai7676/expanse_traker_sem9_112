const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

const connectDB = require("./config/database");
const Category = require("./models/Category");
const AuditLog = require("./models/AuditLog");

const authRoutes = require("./routes/authroutes");
const expenseRoutes = require("./routes/expenseRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const adminRoutes = require("./routes/adminRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const savingsRoutes = require("./routes/savingsRoutes");
const paymentReminderRoutes = require("./routes/paymentReminderRoutes");
const { startPaymentReminderScheduler } = require("./utils/paymentReminderScheduler");


// Load environment variables
dotenv.config();

const app = express();

const migrateExistingCategories = async () => {
  const defaults = new Set([
    "Food",
    "Transportation",
    "Education",
    "Shopping",
    "Rent & Bills",
    "Entertainment",
    "Health",
    "Technology",
    "Travel",
    "Other"
  ]);

  const unownedCategories = await Category.find({
    $or: [
      { userId: null },
      { userId: { $exists: false } }
    ]
  });

  for (const category of unownedCategories) {
    if (defaults.has(category.name)) {
      category.isDefault = true;
      category.userId = null;
      await category.save();
      continue;
    }

    const log = await AuditLog.findOne({
      action: "create",
      entityType: "category",
      $or: [
        { entityName: category.name },
        { "details.name": category.name }
      ]
    }).sort({ createdAt: 1 });

    if (log?.actorId) {
      category.userId = log.actorId;
      await category.save();
    }
  }
};


// ==========================================
// MIDDLEWARE
// ==========================================
app.use(cors());
app.use(express.json());


// ==========================================
// ROUTES
// ==========================================
app.use("/api/auth", authRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/budget", budgetRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/savings", savingsRoutes);
app.use("/api/payment-reminders", paymentReminderRoutes);

// ==========================================
// TEST API
// ==========================================
app.get("/", (req, res) => {
  res.json({
    message: "Expense Tracker Backend is running"
  });
});


// ==========================================
// START SERVER
// ==========================================
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to MongoDB first
    await connectDB();

    await Category.syncIndexes();
    await migrateExistingCategories();

    console.log("MongoDB connected successfully");

    startPaymentReminderScheduler();

    // Start Express server only after MongoDB connection
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

startServer();
