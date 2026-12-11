const Notification = require("../models/Notification");
const mongoose = require("mongoose");

const visibleNotifications = (userId, now = new Date()) => ({
  userId,
  $or: [
    { snoozedUntil: null },
    { snoozedUntil: { $exists: false } },
    { snoozedUntil: { $lte: now } }
  ]
});

// GET /api/notifications  -> latest 30 + unread count
const getNotifications = async (req, res) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find(visibleNotifications(req.user.id)).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ ...visibleNotifications(req.user.id), read: false })
    ]);
    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("Get Notifications Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/notifications/:id/read
const markRead = async (req, res) => {
  try {
    await Notification.updateOne(
      { _id: req.params.id, userId: req.user.id },
      { read: true }
    );
    res.json({ message: "Marked as read" });
  } catch (error) {
    console.error("Mark Read Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/notifications/read-all
const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { ...visibleNotifications(req.user.id), read: false },
      { read: true }
    );
    res.json({ message: "All marked as read" });
  } catch (error) {
    console.error("Mark All Read Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const snoozeNotification = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification" });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.user.id,
        kind: "payment_reminder"
      },
      {
        read: false,
        snoozedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000)
      },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: "Payment reminder notification not found" });
    }

    res.json({ message: "Payment reminder snoozed for one day", notification });
  } catch (error) {
    console.error("Snooze Notification Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getNotifications, markRead, markAllRead, snoozeNotification };