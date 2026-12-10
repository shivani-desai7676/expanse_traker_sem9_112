import React, { useCallback, useEffect, useState } from "react";
import { Lightbulb, Lock, PiggyBank, Plus, Sparkles, Target, Trash2, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./Savings.css";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export default function Savings() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [goals, setGoals] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // savings plan form
  const [income, setIncome] = useState("");
  const [targetType, setTargetType] = useState("percent");
  const [targetValue, setTargetValue] = useState("20");

  // new goal form
  const [goalName, setGoalName] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [goalDate, setGoalDate] = useState("");

  // "add money" boxes, one per goal
  const [addAmounts, setAddAmounts] = useState({});

  const load = useCallback(async () => {
    try {
      const [s, g] = await Promise.all([api.get("/savings/summary"), api.get("/savings/goals")]);
      setSummary(s.data.summary);
      setGoals(g.data.goals || []);
      setIncome(s.data.plan.income ? String(s.data.plan.income) : "");
      setTargetType(s.data.plan.targetType);
      setTargetValue(String(s.data.plan.targetValue));
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load savings data.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const savePlan = async (e) => {
    e.preventDefault();
    setMessage(""); setError("");
    try {
      await api.post("/savings/plan", { income: Number(income || 0), targetType, targetValue: Number(targetValue) });
      setMessage("Savings plan saved.");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save plan.");
    }
  };

  const createGoal = async (e) => {
    e.preventDefault();
    setMessage(""); setError("");
    try {
      await api.post("/savings/goals", { name: goalName, targetAmount: Number(goalAmount), deadline: goalDate || null });
      setGoalName(""); setGoalAmount(""); setGoalDate("");
      setMessage("Goal created.");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create goal.");
    }
  };

  const addMoney = async (id) => {
    setMessage(""); setError("");
    try {
      await api.put(`/savings/goals/${id}/add`, { amount: Number(addAmounts[id]) });
      setAddAmounts((a) => ({ ...a, [id]: "" }));
      setMessage("Money added to your goal.");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add money.");
    }
  };

  const removeGoal = async (id) => {
    if (!window.confirm("Delete this goal?")) return;
    try {
      await api.delete(`/savings/goals/${id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete goal.");
    }
  };

  const s = summary;

  return (
    <AppLayout>
      <div className="page-intro">
        <div>
          <h2>Savings</h2>
          <p>Compulsory expenses are kept out of your savings target, so it stays realistic.</p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* ---------- status banner ---------- */}
      {s && !s.hasBudget && (
        <div className="sv-banner sv-warn">
          <strong>Set a monthly budget first</strong>
          <span>Your savings plan is worked out from your budget.</span>
          <button className="secondary-btn" onClick={() => navigate("/budget")}>Go to Budget</button>
        </div>
      )}
      {s && s.hasBudget && (
        <div className={`sv-banner ${s.onTrack ? "sv-good" : "sv-warn"}`}>
          <strong>{s.onTrack ? "You're on track to save" : "You're behind your savings plan"}</strong>
          <span>
            {s.onTrack
              ? `You can still spend ${money(s.flexibleLeft)} on flexible things and reach your ${money(s.target)} target.`
              : `You've spent ${money(-s.flexibleLeft)} more than planned on flexible things (food outside, shopping, fun). Cutting those is the easiest way to catch up.`}
          </span>
        </div>
      )}

      {/* ---------- summary cards ---------- */}
      {s && s.hasBudget && (
        <div className="sv-cards">
          <div className="card sv-card"><PiggyBank size={20} /><p>You can still save</p><strong>{money(s.projectedSavings)}</strong><small>Unspent budget right now</small></div>
          <div className="card sv-card"><Target size={20} /><p>Savings target</p><strong>{money(s.target)}</strong><small>From your flexible money only</small></div>
          <div className="card sv-card"><Lock size={20} /><p>Compulsory spent</p><strong>{money(s.fixedSpent)}</strong><small>Not counted against savings</small></div>
          <div className="card sv-card"><Wallet size={20} /><p>Flexible spent</p><strong>{money(s.flexibleSpent)}</strong><small>of {money(s.spendableFlexible)} planned</small></div>
        </div>
      )}
      {s && s.savingsRate !== null && s.hasBudget && (
        <p className="sv-note">Savings rate: {s.savingsRate}% of your monthly income.</p>
      )}

      {s && s.hasBudget && (s.recommendations?.length > 0 || s.goalMonthlyNeeded > 0) && (
        <div className="card sv-recommendations">
          <div className="sv-recommendation-title">
            <Lightbulb size={18} />
            <h3>Ways to reach your savings goals</h3>
          </div>
          {s.neededCut > 0 ? (
            <p>
              This month, your flexible spending is <b>{money(s.flexibleSpent)}</b>.
              It is <b>{money(s.neededCut)}</b> above the safe limit. Reduce the flexible categories below to protect <b>{money(s.target)}</b> of savings:
            </p>
          ) : s.savingsUsed > 0 ? (
            <p>
              This month, expenses exceeded the budget by <b>{money(s.savingsUsed)}</b>, so savings money may be used. Reduce the flexible categories below to stop using savings:
            </p>
          ) : (
            <p>You are on track. Try these small changes to reach your goals faster:</p>
          )}
          {s.recommendations?.length > 0 && (
            <div className="sv-recommendation-list">
              {s.recommendations.map((item) => (
                <span key={item.category}>Reduce <b>{item.category}</b> by about {money(item.amount)}</span>
              ))}
            </div>
          )}
          {s.goalMonthlyNeeded > 0 && (
            <p className="sv-recommendation-goal">
              Your deadlines need about <b>{money(s.goalMonthlyNeeded)}</b> saved in total per month.
            </p>
          )}
        </div>
      )}

      <div className="sv-grid">
        {/* ---------- plan form ---------- */}
        <div className="card form-card sv-form">
          <h3>Savings plan</h3>
          <form onSubmit={savePlan}>
            <div className="field">
              <label>Monthly income / pocket money (optional)</label>
              <input type="number" min="0" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="e.g. 12000" />
            </div>
            <div className="field">
              <label>I want to save</label>
              <div className="sv-row">
                <input type="number" min="0" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
                <select value={targetType} onChange={(e) => setTargetType(e.target.value)}>
                  <option value="percent">% of flexible money</option>
                  <option value="amount">₹ per month</option>
                </select>
              </div>
            </div>
            <p className="sv-hint">Mark your compulsory categories (rent, fees, recharge) as <b>Fixed</b> on the Categories page.</p>
            <div className="form-actions"><button className="primary-btn">Save plan</button></div>
          </form>
        </div>

        {/* ---------- new goal form ---------- */}
        <div className="card form-card sv-form">
          <h3>New savings goal</h3>
          <form onSubmit={createGoal}>
            <div className="field">
              <label>Goal name</label>
              <input value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. Laptop" />
            </div>
            <div className="field">
              <label>Target amount (₹)</label>
              <input type="number" min="1" value={goalAmount} onChange={(e) => setGoalAmount(e.target.value)} placeholder="e.g. 30000" />
            </div>
            <div className="field">
              <label>Reach it by (optional)</label>
              <input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
            </div>
            <div className="form-actions"><button className="primary-btn"><Plus size={16} /> Add goal</button></div>
          </form>
        </div>
      </div>

      {/* ---------- goals ---------- */}
      <h3 className="sv-title">Your goals</h3>
      {goals.length === 0 ? (
        <div className="card sv-empty">No goals yet. Create one above, for example "Laptop" or "Trip".</div>
      ) : (
        <div className="sv-goals">
          {goals.map((g) => {
            const pct = Math.min(Math.round((g.savedAmount / g.targetAmount) * 100), 100);
            return (
              <div className={`card sv-goal ${g.completed ? "done" : ""}`} key={g._id}>
                <div className="sv-goal-head">
                  <div>
                    <strong>{g.name}</strong>
                    <span>{money(g.savedAmount)} of {money(g.targetAmount)}</span>
                  </div>
                  <button className="icon-btn danger" onClick={() => removeGoal(g._id)} title="Delete"><Trash2 size={15} /></button>
                </div>
                <div className="sv-bar"><span style={{ width: `${pct}%` }} /></div>
                <small>{g.completed ? "Goal reached! 🎉" : `${pct}% saved · ${money(g.left)} to go`}</small>
                {g.monthlyNeeded && (
                  <p className="sv-suggest"><Sparkles size={13} /> Save {money(g.monthlyNeeded)} per month to reach this by {new Date(g.deadline).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}.</p>
                )}
                {!g.completed && (
                  <div className="sv-add">
                    <input type="number" min="1" placeholder="Add money (₹)" value={addAmounts[g._id] || ""} onChange={(e) => setAddAmounts((a) => ({ ...a, [g._id]: e.target.value }))} />
                    <button className="primary-btn" onClick={() => addMoney(g._id)}>Add</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppLayout>
  );
}