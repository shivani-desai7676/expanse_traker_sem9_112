const express = require("express");
const router = express.Router();

const { getCaptcha, adminLogin, adminRegister, getStats, getUsers, getUserExpenses, getActivityLogs } = require("../controllers/adminController");
const adminProtect = require("../middleware/adminMiddleware");

router.get("/captcha", getCaptcha);
router.post("/login", adminLogin);
router.post("/register", adminRegister);
router.get("/stats", adminProtect, getStats);
router.get("/users", adminProtect, getUsers);
router.get("/users/:id/expenses", adminProtect, getUserExpenses);
router.get("/activity-logs", adminProtect, getActivityLogs);

module.exports = router;