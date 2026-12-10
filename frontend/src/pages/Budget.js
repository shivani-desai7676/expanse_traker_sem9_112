import React, { useEffect, useState } from "react";
import { IndianRupee, Target, Trash2 } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

// Which warning level the student is at right now
const getLevel = (spent, value) => {
  if (!value) return null;
  const pct = (spent / value) * 100;
  if (spent > value) return "over";
  if (pct >= 100) return "100";
  if (pct >= 90) return "90";
  if (pct >= 75) return "75";
  if (pct >= 50) return "50";
  return null;
};

export default function Budget() {
  const [amount, setAmount] = useState("");
  const [budget, setBudget] = useState(null);
  const [spent, setSpent] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSpent = async () => {
    const e = await api.get("/expenses");
    const now = new Date();
    setSpent(
      (e.data || [])
        .filter((x) => {
          const d = new Date(x.date);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        })
        .reduce((s, x) => s + Number(x.amount || 0), 0)
    );
  };

  useEffect(() => {
    Promise.all([api.get("/budget"), loadSpent()])
      .then(([b]) => setBudget(b.data?.budget || null))
      .catch((e) => setError(e.response?.data?.message || "Unable to load budget."));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    if (!amount || Number(amount) <= 0) return setError("Enter a budget greater than 0.");
    try {
      const r = await api.post("/budget", { amount: Number(amount) });
      setBudget(r.data.budget);
      setAmount("");
      setMessage("Monthly budget saved.");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to save budget.");
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this month's budget?")) return;
    try {
      await api.delete("/budget");
      setBudget(null);
      setMessage("Budget removed.");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to delete budget.");
    }
  };

  const value = Number(budget?.amount || 0);
  const remaining = Math.max(value - spent, 0);
  const rawPercent = value ? (spent / value) * 100 : 0;
  const percent = Math.min(rawPercent, 100);
  const level = getLevel(spent, value);

  const banner = {
    "50": ["Halfway there", "You've used half of your monthly budget."],
    "75": ["75% used", "Spend carefully for the rest of the month."],
    "90": ["Almost out of budget", "Only 10% of your monthly budget is left."],
    "100": ["Budget fully used", "You've reached your monthly budget."],
    over: ["Over budget!", `You're over budget by ${inr(spent - value)}.`],
  };

  return (
    <AppLayout>
      <div className="page-intro">
        <div>
          <h2>Monthly Budget</h2>
          <p>Set a simple spending limit and see how much is left.</p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {level && (
        <div className={`budget-banner level-${level}`}>
          <strong>{banner[level][0]}</strong>
          <span>{banner[level][1]}</span>
        </div>
      )}

      <div className="budget-grid">
        <div className="card budget-hero">
          <div className="budget-icon"><Target size={22} /></div>
          <span>Current month</span>
          <strong>{value ? inr(value) : "No budget set"}</strong>
          <p>
            {value
              ? `${spent.toLocaleString("en-IN")} spent · ${inr(remaining)} remaining`
              : "Set your monthly budget below."}
          </p>
          {value > 0 && (
            <>
              <div className="budget-progress"><span style={{ width: `${percent}%` }} /></div>
              <small>{Math.round(rawPercent)}% of budget used</small>
            </>
          )}
        </div>

        <div className="card form-card budget-form">
          <h3>Set monthly budget</h3>
          <form onSubmit={save}>
            <div className="field">
              <label><IndianRupee size={13} /> Budget amount</label>
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 10000"
              />
            </div>
            <div className="form-actions">
              <button className="primary-btn">Save Budget</button>
              {value > 0 && (
                <button type="button" className="secondary-btn" onClick={remove}>
                  <Trash2 size={15} /> Remove
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}