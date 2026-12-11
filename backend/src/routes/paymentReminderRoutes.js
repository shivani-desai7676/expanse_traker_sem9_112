const express = require("express");
const router = express.Router();

const {
  getPaymentReminders,
  createPaymentReminder,
  updatePaymentReminder,
  markPaymentReminderPaid,
  deletePaymentReminder
} = require("../controllers/paymentReminderController");
const protect = require("../middleware/authMiddleware");

router.get("/", protect, getPaymentReminders);
router.post("/", protect, createPaymentReminder);
router.put("/:id", protect, updatePaymentReminder);
router.put("/:id/paid", protect, markPaymentReminderPaid);
router.delete("/:id", protect, deletePaymentReminder);

module.exports = router;
