import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, CalendarDays, CalendarClock, ChevronRight, IndianRupee, Pencil, Plus, Receipt, Trash2, WalletCards } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./Dashboard.css";

const iconFor = (name = "") => {
  const value = name.toLowerCase();
  if (value.includes("food")) return "🍴";
  if (value.includes("travel") || value.includes("transport")) return "🚌";
  if (value.includes("shop")) return "🛍️";
  if (value.includes("education")) return "📚";
  if (value.includes("health")) return "💊";
  if (value.includes("bill") || value.includes("rent")) return "🧾";
  return "💳";
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [budget, setBudget] = useState(0);
  const [selectedMonthKey, setSelectedMonthKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reminderError, setReminderError] = useState("");
  const [message, setMessage] = useState("");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const name = user?.name || "Student";
  const hour = new Date().getHours();
  const greeting =
    hour >= 5 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 17
        ? "Good afternoon"
        : hour >= 17 && hour < 21
          ? "Good evening"
          : "Good night";

  const load = useCallback(async () => {
    try {
      setLoading(true); setError(""); setReminderError("");
      const remindersRequest = api.get("/payment-reminders").catch((e) => {
        setReminderError(e.response?.data?.message || "Unable to load payment reminders.");
        return null;
      });
      const [expenseRes, budgetRes, reminderRes] = await Promise.all([
        api.get("/expenses"),
        api.get("/budget"),
        remindersRequest
      ]);
      setExpenses(Array.isArray(expenseRes.data) ? expenseRes.data : []);
      setBudget(Number(budgetRes.data?.budget?.amount || 0));
      if (reminderRes) setReminders(reminderRes.data.reminders || []);
    } catch (e) {
      if (e.response?.status === 401) { localStorage.clear(); navigate("/login"); return; }
      setError(e.response?.data?.message || "Unable to load dashboard data.");
    } finally { setLoading(false); }
  }, [navigate]);

  useEffect(() => { load(); }, [load]);

  const [now] = useState(() => new Date());
  const monthExpenses = useMemo(() => expenses.filter((e) => {
    const d = new Date(e.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }), [expenses, now]);
  const spendingComparison = useMemo(() => {
    const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousDay = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate());
    const previousEnd = new Date(
      previousStart.getFullYear(),
      previousStart.getMonth(),
      previousDay,
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds()
    );
    const sumBetween = (start, end) => expenses.reduce((sum, expense) => {
      const expenseDate = new Date(expense.date);
      return expenseDate >= start && expenseDate <= end
        ? sum + Number(expense.amount || 0)
        : sum;
    }, 0);
    const currentTotal = sumBetween(currentStart, now);
    const previousTotal = sumBetween(previousStart, previousEnd);

    return {
      currentTotal,
      previousTotal,
      difference: currentTotal - previousTotal,
      currentPeriod: `1–${now.getDate()} ${now.toLocaleString("en-IN", { month: "short" })}`,
      previousPeriod: `1–${previousDay} ${previousStart.toLocaleString("en-IN", { month: "short" })}`
    };
  }, [expenses, now]);
  const todayExpenses = useMemo(() => expenses.filter((e) => {
    const d = new Date(e.date); return d.toDateString() === now.toDateString();
  }), [expenses, now]);
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const monthly = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const today = todayExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const remaining = Math.max(budget - monthly, 0);
  const upcomingReminders = reminders
    .filter((reminder) => reminder.status === "pending")
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 3);

  const categoryTotals = useMemo(() => {
    const map = {};
    monthExpenses.forEach((e) => {
      const name = e.category?.name || "Other";
      map[name] = (map[name] || 0) + Number(e.amount || 0);
    });
    return Object.entries(map).sort((a,b) => b[1] - a[1]);
  }, [monthExpenses]);

  const maxCategory = Math.max(...categoryTotals.map(([,v]) => v), 1);
  const monthSeries = useMemo(() => {
    const result = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = expenses.filter((e) => { const ed = new Date(e.date); return ed.getMonth() === d.getMonth() && ed.getFullYear() === d.getFullYear(); }).reduce((s,e) => s + Number(e.amount || 0),0);
      result.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleString("en-IN", { month: "short" }),
        fullLabel: d.toLocaleString("en-IN", { month: "long", year: "numeric" }),
        value
      });
    }
    return result;
  }, [expenses, now]);
  const maxMonth = Math.max(...monthSeries.map((x) => x.value), 1);
  const selectedMonth = monthSeries.find((item) => item.key === selectedMonthKey);
  const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
  const date = (d) => new Date(d).toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" });

  const deleteExpense = async (id) => {
    setMessage("");
    setError("");
    try {
      await api.delete(`/expenses/${id}`);
      setExpenses((old) => old.filter((e) => e._id !== id));
      setMessage("Expense deleted.");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to delete expense.");
    }
  };

  return <AppLayout>
    <section className="welcome-row">
      <div><div className="welcome-icon">👋</div><div><h2>{greeting}, {name}!</h2><p>Track your spending, manage your budget and stay in control.</p></div></div>
      <div className="today-pill"><CalendarDays size={16}/> Today · {now.toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"})}</div>
    </section>
    {error && <div className="alert alert-error">{error}</div>}
    {message && <div className="alert alert-success">{message}</div>}
    <section className="stat-grid">
      <div className="stat-card stat-green"><div className="stat-icon"><IndianRupee size={20}/></div><span>Total Expenses</span><strong>{money(total)}</strong><small>All recorded expenses</small></div>
      <div className="stat-card stat-blue"><div className="stat-icon"><CalendarDays size={20}/></div><span>This Month</span><strong>{money(monthly)}</strong><small>{monthExpenses.length} expense{monthExpenses.length !== 1 ? "s" : ""} this month</small></div>
      <div className="stat-card stat-purple"><div className="stat-icon"><Receipt size={20}/></div><span>Today's Expenses</span><strong>{money(today)}</strong><small>{todayExpenses.length} item{todayExpenses.length !== 1 ? "s" : ""} today</small></div>
      <div className="stat-card stat-yellow"><div className="stat-icon"><WalletCards size={20}/></div><span>Budget Left</span><strong>{budget ? money(remaining) : "Not set"}</strong><small>{budget ? `${money(budget)} monthly budget` : "Set a monthly budget"}</small></div>
    </section>

    <section className="card spending-comparison">
      <div className="spending-comparison-heading">
        <div><h3>Spending comparison</h3><p>Month to date compared with the same days last month</p></div>
      </div>
      <div className="spending-comparison-totals">
        <div><span>This month · {spendingComparison.currentPeriod}</span><strong>{money(spendingComparison.currentTotal)}</strong></div>
        <div><span>Last month · {spendingComparison.previousPeriod}</span><strong>{money(spendingComparison.previousTotal)}</strong></div>
      </div>
      <div className={`spending-comparison-change ${spendingComparison.difference > 0 ? "is-up" : spendingComparison.difference < 0 ? "is-down" : "is-even"}`}>
        {spendingComparison.difference > 0
          ? `${money(spendingComparison.difference)} more spent`
          : spendingComparison.difference < 0
            ? `${money(Math.abs(spendingComparison.difference))} less spent`
            : "Spending is unchanged"}
        {spendingComparison.previousTotal > 0 && (
          <span>
            {` (${Math.abs(spendingComparison.difference / spendingComparison.previousTotal * 100).toFixed(1)}% ${
              spendingComparison.difference > 0 ? "higher" : spendingComparison.difference < 0 ? "lower" : "change"
            })`}
          </span>
        )}
        {spendingComparison.previousTotal === 0 && spendingComparison.currentTotal > 0 && <span> (no spending last month in this period)</span>}
      </div>
    </section>

    <section className="card dashboard-reminders">
      <div className="dashboard-reminders-heading">
        <div className="dashboard-reminders-title">
          <span className="dashboard-reminders-icon"><BellRing size={18}/></span>
          <div><h3>Upcoming payments</h3><p>Your next payment reminders</p></div>
        </div>
        <button className="text-btn" onClick={() => navigate("/payment-reminders")}>View all <ChevronRight size={15}/></button>
      </div>
      {loading ? <div className="mini-empty">Loading payment reminders...</div> :
        reminderError ? <div className="mini-empty">{reminderError}</div> :
        upcomingReminders.length === 0 ? (
          <div className="dashboard-reminders-empty">
            <span>No upcoming payments planned.</span>
            <button className="text-btn" onClick={() => navigate("/payment-reminders")}>Add a reminder <ChevronRight size={15}/></button>
          </div>
        ) : (
          <div className="dashboard-reminder-list">
            {upcomingReminders.map((reminder) => {
              const overdue = new Date(reminder.dueDate) < now;
              return (
                <div className="dashboard-reminder-row" key={reminder._id}>
                  <div className="dashboard-reminder-info">
                    <strong>{reminder.title}</strong>
                    <span className={overdue ? "dashboard-reminder-overdue" : ""}>
                      <CalendarClock size={13}/> {overdue ? "Overdue · " : "Due · "}{date(reminder.dueDate)}
                    </span>
                  </div>
                  <strong className="dashboard-reminder-amount">{money(reminder.amount)}</strong>
                </div>
              );
            })}
          </div>
        )}
    </section>

    <section className="dashboard-grid">
      <div className="card chart-card">
        <div className="card-heading dashboard-chart-heading">
          <div><h3>Monthly Expenses</h3><p>Your spending trend over the last six months</p></div>
          <div className="chart-heading-actions">
            {selectedMonth && (
              <div className="selected-month-total" aria-live="polite">
                <span>{selectedMonth.fullLabel} total</span>
                <strong>{money(selectedMonth.value)}</strong>
              </div>
            )}
            <button className="text-btn" onClick={() => navigate("/my-expenses")}>View all <ChevronRight size={15}/></button>
          </div>
        </div>
        <div className="bar-chart">
          {monthSeries.map((item) => {
            const isSelected = selectedMonthKey === item.key;
            const isDimmed = selectedMonthKey && !isSelected;
            return (
              <button
                type="button"
                className={`bar-col ${isSelected ? "is-selected" : ""} ${isDimmed ? "is-dimmed" : ""}`}
                key={item.key}
                aria-label={`${item.fullLabel}: ${money(item.value)}`}
                aria-pressed={isSelected}
                title={`${item.fullLabel}: ${money(item.value)}`}
                onClick={() => setSelectedMonthKey(item.key)}
              >
                <span className="bar-value">{item.value ? money(item.value) : ""}</span>
                <span className="bar-track"><span className="bar-fill" style={{height:`${Math.max((item.value/maxMonth)*100, item.value ? 8 : 2)}%`}}/></span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="card category-card">
        <div className="card-heading"><div><h3>Expense by Category</h3><p>This month's breakdown</p></div></div>
        {categoryTotals.length === 0 ? <div className="mini-empty">No expenses this month yet.</div> : <div className="category-list">{categoryTotals.slice(0,6).map(([cat,value]) => <div className="category-item" key={cat}><div className="category-top"><span><b className="category-emoji">{iconFor(cat)}</b>{cat}</span><strong>{money(value)}</strong></div><div className="progress"><span style={{width:`${(value/maxCategory)*100}%`}}/></div></div>)}</div>}
      </div>
    </section>

    <section className="card recent-card">
      <div className="card-heading"><div><h3>Recent Expenses</h3><p>Your latest spending activity</p></div><button className="primary-btn" onClick={() => navigate("/add-expense")}><Plus size={16}/> Add Expense</button></div>
      {loading ? <div className="empty-state">Loading your expenses...</div> : expenses.length === 0 ? <div className="empty-state"><Receipt size={30}/><p>No expenses recorded yet.</p><button className="primary-btn" onClick={() => navigate("/add-expense")}>Add your first expense</button></div> :
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Action</th></tr></thead><tbody>{expenses.slice(0,6).map((e) => <tr key={e._id}><td>{date(e.date)}</td><td><span className="badge">{iconFor(e.category?.name)} {e.category?.name || "Other"}</span></td><td>{e.description || "—"}</td><td><strong>{money(e.amount)}</strong></td><td><div className="row-actions"><button className="icon-btn" title="Edit" onClick={() => navigate(`/my-expenses?edit=${e._id}`)}><Pencil size={15}/></button><button className="icon-btn danger" title="Delete" onClick={() => deleteExpense(e._id)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>}
    </section>
  </AppLayout>;
}
