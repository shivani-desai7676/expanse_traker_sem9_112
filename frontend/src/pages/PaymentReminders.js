import React, { useCallback, useEffect, useState } from "react";
import { BellRing, CalendarClock, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./PaymentReminders.css";

const toLocalDateTime = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const nextMonthDate = () => {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 9, 0);
  const finalDay = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
  nextMonth.setDate(Math.min(now.getDate(), finalDay));
  return toLocalDateTime(nextMonth);
};

const money = (value) => `₹${Number(value).toLocaleString("en-IN")}`;
const dateTime = (value) => new Date(value).toLocaleString("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

export default function PaymentReminders() {
  const navigate = useNavigate();
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(nextMonthDate);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState("");
  const [paymentToComplete, setPaymentToComplete] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [editingReminder, setEditingReminder] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const [remindersResponse, categoriesResponse] = await Promise.all([
        api.get("/payment-reminders"),
        api.get("/categories")
      ]);
      setReminders(remindersResponse.data.reminders || []);
      setCategories(categoriesResponse.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load reminders and categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const createReminder = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim()) {
      setError("Enter what you need to pay for.");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!dueDate || Number.isNaN(new Date(dueDate).getTime())) {
      setError("Choose a valid due date and time.");
      return;
    }

    try {
      setSaving(true);
      const response = await api.post("/payment-reminders", {
        title: title.trim(),
        amount: Number(amount),
        dueDate: new Date(dueDate).toISOString(),
        notes: notes.trim()
      });
      setReminders((current) => [...current, response.data.reminder].sort(
        (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
      ));
      setTitle("");
      setAmount("");
      setNotes("");
      setMessage("Payment reminder added.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add payment reminder.");
    } finally {
      setSaving(false);
    }
  };

  const markPaid = async (event) => {
    event.preventDefault();
    if (!paymentToComplete) return;
    if (!selectedCategory) {
      setError("Select a category for this expense.");
      return;
    }

    setError("");
    setMessage("");
    setActionId(paymentToComplete._id);
    try {
      const response = await api.put(`/payment-reminders/${paymentToComplete._id}/paid`, {
        category: selectedCategory
      });
      setReminders((current) => current.map((item) =>
        item._id === paymentToComplete._id ? response.data.reminder : item
      ));
      setPaymentToComplete(null);
      setSelectedCategory("");
      setMessage("Payment marked as paid and added to your expenses.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update payment reminder.");
    } finally {
      setActionId("");
    }
  };

  const openEdit = (reminder) => {
    setEditingReminder(reminder);
    setEditTitle(reminder.title);
    setEditAmount(String(reminder.amount));
    setEditDueDate(toLocalDateTime(new Date(reminder.dueDate)));
    setEditNotes(reminder.notes || "");
    setError("");
    setMessage("");
  };

  const updateReminder = async (event) => {
    event.preventDefault();
    if (!editingReminder) return;
    if (!editTitle.trim() || !editAmount || Number(editAmount) <= 0) {
      setError("Enter a name and an amount greater than 0.");
      return;
    }
    if (!editDueDate || Number.isNaN(new Date(editDueDate).getTime())) {
      setError("Choose a valid due date and time.");
      return;
    }

    setError("");
    setMessage("");
    setActionId(editingReminder._id);
    try {
      const response = await api.put(`/payment-reminders/${editingReminder._id}`, {
        title: editTitle.trim(),
        amount: Number(editAmount),
        dueDate: new Date(editDueDate).toISOString(),
        notes: editNotes.trim()
      });
      setReminders((current) => current.map((item) =>
        item._id === editingReminder._id ? response.data.reminder : item
      ).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)));
      setEditingReminder(null);
      setMessage("Payment reminder updated. Its alerts now follow the updated due date.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update payment reminder.");
    } finally {
      setActionId("");
    }
  };

  const removeReminder = async (reminder) => {
    setError("");
    setMessage("");
    setActionId(reminder._id);
    try {
      await api.delete(`/payment-reminders/${reminder._id}`);
      setReminders((current) => current.filter((item) => item._id !== reminder._id));
      setMessage("Payment reminder deleted.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete payment reminder.");
    } finally {
      setActionId("");
    }
  };

  const pending = reminders.filter((reminder) => reminder.status === "pending");
  const paid = reminders.filter((reminder) => reminder.status === "paid");

  return (
    <AppLayout>
      <div className="page-intro">
        <div>
          <h2>Payment Reminders</h2>
          <p>Plan upcoming bills, fees, rent, and other payments so you do not miss them.</p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && !paymentToComplete && !editingReminder && <div className="alert alert-error">{error}</div>}

      <div className="payment-reminder-layout">
        <section className="card payment-reminder-form">
          <div className="payment-reminder-heading">
            <div className="payment-reminder-icon"><BellRing size={19} /></div>
            <div><h3>Add a payment</h3><p>Choose when you want a reminder.</p></div>
          </div>
          <form onSubmit={createReminder}>
            <div className="field">
              <label htmlFor="payment-title">What do you need to pay?</label>
              <input id="payment-title" maxLength="100" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Hostel fees, rent, internet" required />
            </div>
            <div className="field">
              <label htmlFor="payment-amount">Amount (₹)</label>
              <input id="payment-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 5000" required />
            </div>
            <div className="field">
              <label htmlFor="payment-due-date"><CalendarClock size={13} /> Due date and time</label>
              <input id="payment-due-date" type="datetime-local" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required />
            </div>
            <p className="payment-reminder-schedule">
              <BellRing size={14} /> Automatic reminders: 1 week and 1 day before the due date.
            </p>
            <div className="field">
              <label htmlFor="payment-notes">Notes (optional)</label>
              <textarea id="payment-notes" maxLength="500" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add any useful details" />
            </div>
            <button type="submit" className="primary-btn" disabled={saving}>
              <Plus size={16} /> {saving ? "Saving..." : "Add reminder"}
            </button>
          </form>
        </section>

        <section className="payment-reminder-list">
          <div className="payment-list-heading">
            <div><h3>Upcoming payments</h3><p>{pending.length} unpaid reminder{pending.length === 1 ? "" : "s"}</p></div>
          </div>
          {loading ? <div className="card empty-state">Loading reminders...</div> : pending.length === 0 ? (
            <div className="card empty-state">No upcoming payments. Add one to get a reminder.</div>
          ) : pending.map((reminder) => {
            const overdue = new Date(reminder.dueDate) < new Date();
            return (
              <article className={`card payment-reminder-item ${overdue ? "is-overdue" : ""}`} key={reminder._id}>
                <div className="payment-reminder-info">
                  <div className="payment-reminder-title-row">
                    <h4>{reminder.title}</h4>
                    <span className={`payment-status ${overdue ? "overdue" : ""}`}>{overdue ? "Overdue" : "Upcoming"}</span>
                  </div>
                  <strong className="payment-reminder-amount">{money(reminder.amount)}</strong>
                  <p><CalendarClock size={14} /> Due {dateTime(reminder.dueDate)}</p>
                  {reminder.notes && <p className="payment-reminder-notes">{reminder.notes}</p>}
                </div>
                <div className="payment-reminder-actions">
                  <button className="secondary-btn" disabled={actionId === reminder._id} onClick={() => openEdit(reminder)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button className="secondary-btn" disabled={actionId === reminder._id} onClick={() => {
                    setPaymentToComplete(reminder);
                    setSelectedCategory("");
                    setError("");
                    setMessage("");
                  }}>
                    <Check size={15} /> Mark paid
                  </button>
                  <button className="icon-btn danger" title="Delete reminder" aria-label={`Delete ${reminder.title} reminder`} disabled={actionId === reminder._id} onClick={() => removeReminder(reminder)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}

          {paid.length > 0 && (
            <div className="paid-reminder-section">
              <h3>Paid</h3>
              {paid.map((reminder) => (
                <article className="card payment-reminder-item is-paid" key={reminder._id}>
                  <div className="payment-reminder-info">
                    <div className="payment-reminder-title-row"><h4>{reminder.title}</h4><span className="payment-status paid">Paid</span></div>
                    <strong className="payment-reminder-amount">{money(reminder.amount)}</strong>
                    <p><CalendarClock size={14} /> Due {dateTime(reminder.dueDate)}</p>
                  </div>
                  <button className="icon-btn danger" title="Delete reminder" aria-label={`Delete ${reminder.title} reminder`} disabled={actionId === reminder._id} onClick={() => removeReminder(reminder)}>
                    <Trash2 size={15} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {paymentToComplete && (
        <div className="modal-backdrop">
          <section className="card payment-paid-modal" role="dialog" aria-modal="true" aria-labelledby="payment-paid-title">
            <div className="modal-head">
              <div>
                <h3 id="payment-paid-title">Choose an expense category</h3>
                <p>{paymentToComplete.title} · {money(paymentToComplete.amount)}</p>
              </div>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => {
                setPaymentToComplete(null);
                setError("");
              }}><X size={17} /></button>
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            {categories.length === 0 ? (
              <div>
                <p className="payment-category-empty">Create a category before recording this payment as an expense.</p>
                <div className="form-actions">
                  <button type="button" className="secondary-btn" onClick={() => setPaymentToComplete(null)}>Cancel</button>
                  <button type="button" className="primary-btn" onClick={() => navigate("/categories")}>Go to categories</button>
                </div>
              </div>
            ) : (
              <form onSubmit={markPaid}>
                <div className="field">
                  <label htmlFor="paid-payment-category">Category</label>
                  <select
                    id="paid-payment-category"
                    value={selectedCategory}
                    onChange={(event) => setSelectedCategory(event.target.value)}
                    required
                  >
                    <option value="">Select a category</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>{category.name}</option>
                    ))}
                  </select>
                </div>
                <p className="payment-category-hint">This payment will be added to your expense history.</p>
                <div className="form-actions">
                  <button type="button" className="secondary-btn" onClick={() => {
                    setPaymentToComplete(null);
                    setError("");
                  }}>Cancel</button>
                  <button type="submit" className="primary-btn" disabled={actionId === paymentToComplete._id}>
                    <Check size={15} /> {actionId === paymentToComplete._id ? "Saving..." : "Confirm paid"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {editingReminder && (
        <div className="modal-backdrop">
          <section className="card payment-paid-modal" role="dialog" aria-modal="true" aria-labelledby="edit-reminder-title">
            <div className="modal-head">
              <div>
                <h3 id="edit-reminder-title">Edit payment reminder</h3>
                <p>Update the payment details or due date.</p>
              </div>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => {
                setEditingReminder(null);
                setError("");
              }}><X size={17} /></button>
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={updateReminder}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="edit-payment-title">Payment name</label>
                  <input id="edit-payment-title" maxLength="100" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="edit-payment-amount">Amount (₹)</label>
                  <input id="edit-payment-amount" type="number" min="0.01" step="0.01" value={editAmount} onChange={(event) => setEditAmount(event.target.value)} required />
                </div>
                <div className="field full">
                  <label htmlFor="edit-payment-date">Due date and time</label>
                  <input id="edit-payment-date" type="datetime-local" value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)} required />
                </div>
                <div className="field full">
                  <label htmlFor="edit-payment-notes">Notes (optional)</label>
                  <textarea id="edit-payment-notes" maxLength="500" value={editNotes} onChange={(event) => setEditNotes(event.target.value)} />
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="secondary-btn" onClick={() => {
                  setEditingReminder(null);
                  setError("");
                }}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionId === editingReminder._id}>
                  {actionId === editingReminder._id ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppLayout>
  );
}
