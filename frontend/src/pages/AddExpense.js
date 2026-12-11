import React, { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, CircleDollarSign, FileText, Tags } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";

const toLocalDateTime = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

export default function AddExpense() {
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => toLocalDateTime(new Date()));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get("/categories").then((r) => setCategories(r.data || [])).catch((e) => setError(e.response?.data?.message || "Unable to load categories.")); }, []);

  const submit = async (e) => {
    e.preventDefault(); setMessage(""); setError("");
    if (!category) return setError("Please select a category.");
    if (!amount || Number(amount) <= 0) return setError("Please enter an amount greater than 0.");
    if (!date || Number.isNaN(new Date(date).getTime())) return setError("Please enter a valid date and time.");
    try { setSaving(true); await api.post("/expenses", { category, amount:Number(amount), description, date: new Date(date).toISOString() }); setMessage("Expense added successfully!"); setCategory(""); setAmount(""); setDescription(""); setDate(toLocalDateTime(new Date())); }
    catch (e) { setError(e.response?.data?.message || "Unable to add expense."); }
    finally { setSaving(false); }
  };

  return <AppLayout><div className="page-intro"><div><h2>Add a new expense</h2><p>Record a purchase now so your dashboard stays accurate.</p></div></div>
    {message && <div className="alert alert-success"><CheckCircle2 size={16}/> {message}</div>}
    {error && <div className="alert alert-error">{error}</div>}
    <div className="card form-card">
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="field"><label><Tags size={13}/> Category</label><select value={category} onChange={(e)=>setCategory(e.target.value)}><option value="">Select category</option>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
          <div className="field"><label><CircleDollarSign size={13}/> Amount (₹)</label><input type="number" min="1" value={amount} onChange={(e)=>setAmount(e.target.value)} placeholder="e.g. 250" /></div>
          <div className="field"><label><CalendarClock size={13}/> Date and time</label><input type="datetime-local" value={date} max={toLocalDateTime(new Date())} onChange={(e)=>setDate(e.target.value)} required /></div>
          <div className="field full"><label><FileText size={13}/> Description</label><textarea value={description} onChange={(e)=>setDescription(e.target.value)} placeholder="What did you spend on?" /></div>
        </div>
        <div className="form-actions"><button type="submit" className="primary-btn" disabled={saving}>{saving ? "Saving..." : "Save Expense"}</button></div>
      </form>
    </div>
  </AppLayout>;
}
