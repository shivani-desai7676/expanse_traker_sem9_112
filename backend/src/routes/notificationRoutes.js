const express = require("express");
const router = express.Router();

const {
  getNotifications,
  markRead,
  markAllRead,
  snoozeNotification
} = require("../controllers/notificationController");
const protect = require("../middleware/authMiddleware");

router.get("/", protect, getNotifications);
router.put("/read-all", protect, markAllRead); // keep above "/:id/read"
router.put("/:id/snooze", protect, snoozeNotification);
router.put("/:id/read", protect, markRead);

module.exports = router;