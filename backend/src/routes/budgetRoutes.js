const express = require("express");

const router = express.Router();

const {
  setBudget,
  getBudget,
  deleteBudget,
} = require("../controllers/budgetController");

const protect = require("../middleware/authMiddleware");

// Set / Update budget
router.post(
  "/",
  protect,
  setBudget
);

// Get current month budget
router.get(
  "/",
  protect,
  getBudget
);

// Delete current month budget
router.delete(
  "/",
  protect,
  deleteBudget
);

module.exports = router;
