const express = require("express");
const router = express.Router();

const {
  getSummary,
  getPlan,
  savePlan,
  toggleFixed,
  getGoals,
  createGoal,
  addToGoal,
  deleteGoal
} = require("../controllers/savingsController");
const protect = require("../middleware/authMiddleware");

router.get("/summary", protect, getSummary);

router.get("/plan", protect, getPlan);
router.post("/plan", protect, savePlan);
router.put("/fixed/:categoryId", protect, toggleFixed);

router.get("/goals", protect, getGoals);
router.post("/goals", protect, createGoal);
router.put("/goals/:id/add", protect, addToGoal);
router.delete("/goals/:id", protect, deleteGoal);

module.exports = router;