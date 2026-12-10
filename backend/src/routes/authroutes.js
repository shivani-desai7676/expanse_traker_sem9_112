const express = require("express");

const router = express.Router();

const {
    register,
    login,
    logout,
    ping,
    getResetCaptcha,
    verifyResetEmail,
    resetPassword
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");


// Registration
router.post("/register", register);


// Login
router.post("/login", login);


// Logout (marks the user offline)
router.post("/logout", protect, logout);


// Heartbeat (frontend calls this every minute while the user is logged in)
router.post("/ping", protect, ping);


// ---------- Forgot password ----------
router.get("/forgot-password/captcha", getResetCaptcha);
router.post("/forgot-password/verify-email", verifyResetEmail);
router.post("/forgot-password/reset", resetPassword);


module.exports = router;