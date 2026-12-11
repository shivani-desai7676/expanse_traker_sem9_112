const PaymentReminder = require("../models/PaymentReminder");
const Notification = require("../models/Notification");

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const REMINDER_OFFSETS = [7, 1];

const processDuePaymentReminders = async () => {
  const now = new Date();
  const reminders = await PaymentReminder.find({
    status: "pending",
    dueDate: { $lte: new Date(now.getTime() + REMINDER_OFFSETS[0] * DAY_IN_MS) }
  });

  for (const reminder of reminders) {
    for (const offsetDays of REMINDER_OFFSETS) {
      const remindAt = new Date(reminder.dueDate.getTime() - offsetDays * DAY_IN_MS);
      if (remindAt > now) continue;

      try {
        const dueDate = new Date(reminder.dueDate);
        const daysUntilDue = Math.ceil((dueDate - now) / DAY_IN_MS);
        const timing = dueDate <= now
          ? "is overdue"
          : daysUntilDue === 1
            ? "is due within a day"
            : `is due in ${daysUntilDue} days`;
        const amount = `₹${Number(reminder.amount).toLocaleString("en-IN")}`;
        const title = dueDate <= now
          ? "Payment overdue"
          : daysUntilDue === 1
            ? "Payment due soon"
            : offsetDays === 7 && daysUntilDue >= 6
              ? "One-week payment reminder"
              : offsetDays === 1
                ? "One-day payment reminder"
                : "Upcoming payment reminder";

        await Notification.updateOne(
          { paymentReminderId: reminder._id, reminderOffsetDays: offsetDays },
          {
            $setOnInsert: {
              userId: reminder.userId,
              level: "reminder",
              kind: "payment_reminder",
              paymentReminderId: reminder._id,
              reminderOffsetDays: offsetDays,
              title,
              message: `${reminder.title} (${amount}) ${timing}.`
            }
          },
          { upsert: true }
        );
      } catch (error) {
        console.error(`Payment Reminder Notification Error (${reminder._id}, ${offsetDays} days):`, error);
      }
    }
  }
};

const startPaymentReminderScheduler = () => {
  const run = () => {
    processDuePaymentReminders().catch((error) => {
      console.error("Payment Reminder Scheduler Error:", error);
    });
  };

  run();
  return setInterval(run, 60000);
};

module.exports = { startPaymentReminderScheduler };
