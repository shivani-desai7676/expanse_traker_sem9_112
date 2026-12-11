import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import api from "../services/api";
import "./Notifications.css";

const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return new Date(d).toLocaleDateString("en-IN");
};

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [snoozingId, setSnoozingId] = useState("");
  const box = useRef(null);
  const loaded = useRef(false);
  const itemsRef = useRef([]);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/notifications");
      const notifications = res.data.notifications || [];
      const previousIds = new Set(itemsRef.current.map((item) => item._id));
      const reminder = notifications.find((item) =>
        item.kind === "payment_reminder" &&
        !item.read &&
        (!loaded.current || !previousIds.has(item._id))
      );
      if (reminder) setToast(reminder);
      loaded.current = true;
      itemsRef.current = notifications;
      setItems(notifications);
      setUnread(res.data.unreadCount || 0);
    } catch (e) {
      /* ignore, bell just stays as it is */
    }
  }, []);

  // Load now, then check again every 30 seconds
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  // A budget level was just crossed -> show the popup and refresh the list
  useEffect(() => {
    const onAlert = (e) => {
      setToast(e.detail);
      load();
    };
    window.addEventListener("budget-alert", onAlert);
    return () => window.removeEventListener("budget-alert", onAlert);
  }, [load]);

  // Popup disappears after 6 seconds
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Close the dropdown when clicking outside it
  useEffect(() => {
    const onClick = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const markRead = async (n) => {
    if (n.read) return;
    setItems((old) => old.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
    setUnread((c) => Math.max(c - 1, 0));
    try { await api.put(`/notifications/${n._id}/read`); } catch (e) { load(); }
  };

  const markAll = async () => {
    setItems((old) => old.map((x) => ({ ...x, read: true })));
    setUnread(0);
    try { await api.put("/notifications/read-all"); } catch (e) { load(); }
  };

  const snooze = async (notification) => {
    setSnoozingId(notification._id);
    setItems((old) => old.filter((item) => item._id !== notification._id));
    itemsRef.current = itemsRef.current.filter((item) => item._id !== notification._id);
    if (!notification.read) setUnread((count) => Math.max(count - 1, 0));
    try {
      await api.put(`/notifications/${notification._id}/snooze`);
      setToast({
        level: "reminder",
        title: "Reminder snoozed",
        message: "We'll show it again in one day."
      });
    } catch (e) {
      load();
    } finally {
      setSnoozingId("");
    }
  };

  return (
    <>
      <div className="notif-wrap" ref={box}>
        <button className="notif-bell" onClick={() => setOpen((o) => !o)} aria-label="Notifications">
          <Bell size={20} />
          {unread > 0 && <span className="notif-count">{unread > 9 ? "9+" : unread}</span>}
        </button>

        {open && (
          <div className="notif-dropdown">
            <div className="notif-head">
              <strong>Notifications</strong>
              {unread > 0 && (
                <button onClick={markAll}><CheckCheck size={14} /> Mark all as read</button>
              )}
            </div>

            <div className="notif-list">
              {items.length === 0 ? (
                <p className="notif-empty">No notifications yet. Budget alerts and payment reminders will appear here.</p>
              ) : (
                items.map((n) => (
                  <div
                    key={n._id}
                    className={`notif-item level-${n.level} ${n.read ? "" : "unread"}`}
                    onClick={() => markRead(n)}
                  >
                    <span className="notif-dot" />
                    <div>
                      <strong>{n.title}</strong>
                      <p>{n.message}</p>
                      <small>{timeAgo(n.createdAt)}</small>
                      {n.kind === "payment_reminder" && (
                        <button
                          className="notif-snooze"
                          disabled={snoozingId === n._id}
                          onClick={(event) => {
                            event.stopPropagation();
                            snooze(n);
                          }}
                        >
                          {snoozingId === n._id ? "Snoozing..." : "Snooze for 1 day"}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className={`notif-toast level-${toast.level}`} role="alert">
          <div>
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
          </div>
          <button onClick={() => setToast(null)} aria-label="Close"><X size={16} /></button>
        </div>
      )}
    </>
  );
}