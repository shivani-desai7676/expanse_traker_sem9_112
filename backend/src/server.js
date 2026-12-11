const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

const connectDB = require("./config/database");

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
