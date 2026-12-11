import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronRight, IndianRupee, Pencil, Plus, Receipt, Trash2, WalletCards } from "lucide-react";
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
  const [budget, setBudget] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
      setLoading(true); setError("");
      const [expenseRes, budgetRes] = await Promise.all([api.get("/expenses"), api.get("/budget")]);
      setExpenses(Array.isArray(expenseRes.data) ? expenseRes.data : []);
      setBudget(Number(budgetRes.data?.budget?.amount || 0));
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
  const todayExpenses = useMemo(() => expenses.filter((e) => {
    const d = new Date(e.date); return d.toDateString() === now.toDateString();
  }), [expenses, now]);
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const monthly = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const today = todayExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const remaining = Math.max(budget - monthly, 0);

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
      result.push({ label:d.toLocaleString("en-IN",{month:"short"}), value });
    }
    return result;
  }, [expenses, now]);
  const maxMonth = Math.max(...monthSeries.map((x) => x.value), 1);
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

    <section className="dashboard-grid">
      <div className="card chart-card">
        <div className="card-heading"><div><h3>Monthly Expenses</h3><p>Your spending trend over the last six months</p></div><button className="text-btn" onClick={() => navigate("/my-expenses")}>View all <ChevronRight size={15}/></button></div>
        <div className="bar-chart">
          {monthSeries.map((item) => <div className="bar-col" key={item.label}><div className="bar-value">{item.value ? money(item.value).replace("₹", "₹") : ""}</div><div className="bar-track"><div className="bar-fill" style={{height:`${Math.max((item.value/maxMonth)*100, item.value ? 8 : 2)}%`}}/></div><span>{item.label}</span></div>)}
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
