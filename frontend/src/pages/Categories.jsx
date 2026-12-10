import React, { useEffect, useState } from "react";
import { Plus, Tags, Trash2 } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./Savings.css";

const defaults = ["Food", "Transportation", "Education", "Shopping", "Rent & Bills", "Entertainment", "Health", "Technology", "Travel", "Other"];

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [fixedIds, setFixedIds] = useState([]); // categories this student marked as compulsory
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => {
    api.get("/categories")
      .then((r) => setCategories(r.data || []))
      .catch((e) => setError(e.response?.data?.message || "Unable to load categories."));
    api.get("/savings/plan")
      .then((r) => setFixedIds((r.data?.plan?.fixedCategories || []).map(String)))
      .catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const add = async (n) => {
    try {
      setError("");
      const r = await api.post("/categories", { name: n });
      setCategories((x) => [...x, r.data.category]);
      setMessage(`${n} added successfully.`);
      setName("");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to add category.");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this category? Existing expenses may still reference it.")) return;
    try {
      await api.delete(`/categories/${id}`);
      setCategories((x) => x.filter((c) => c._id !== id));
    } catch (e) {
      setError(e.response?.data?.message || "Unable to delete category.");
    }
  };

  // Fixed = compulsory expense (rent, fees...). Not counted against savings.
  const toggleFixed = async (id) => {
    try {
      const r = await api.put(`/savings/fixed/${id}`);
      setFixedIds((r.data.fixedCategories || []).map(String));
    } catch (e) {
      setError(e.response?.data?.message || "Unable to update category.");
    }
  };

  return (
    <AppLayout>
      <div className="page-intro">
        <div>
          <h2>Categories</h2>
          <p>Organize your spending. Mark compulsory ones (rent, fees) as Fixed so they don't count against your savings.</p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="category-page-grid">
        <div className="card category-panel">
          <div className="panel-title">
            <div className="panel-icon"><Tags size={18} /></div>
            <div><h3>Quick add</h3><p>Choose a common student expense category.</p></div>
          </div>
          <div className="default-category-grid">
            {defaults.map((item) => {
              const exists = categories.some((c) => c.name.toLowerCase() === item.toLowerCase());
              return (
                <button key={item} disabled={exists} className={`category-chip ${exists ? "added" : ""}`} onClick={() => add(item)}>
                  {item}{exists ? " ✓" : " +"}
                </button>
              );
            })}
          </div>
        </div>

        <div className="card category-panel">
          <div className="panel-title">
            <div className="panel-icon"><Plus size={18} /></div>
            <div><h3>Custom category</h3><p>Create a category that matches your lifestyle.</p></div>
          </div>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add(name.trim()); }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hostel" />
            <button className="primary-btn"><Plus size={16} /> Add</button>
          </form>

          <div className="my-category-list">
            <h4>Your categories</h4>
            {categories.length ? categories.map((c) => {
              const isFixed = fixedIds.includes(String(c._id));
              return (
                <div className="category-row" key={c._id}>
                  <span><b>{c.name.slice(0, 1).toUpperCase()}</b>{c.name}</span>
                  <div className="row-right">
                    <button
                      className={`type-btn ${isFixed ? "fixed" : ""}`}
                      onClick={() => toggleFixed(c._id)}
                      title="Click to switch between Fixed (compulsory) and Flexible"
                    >
                      {isFixed ? "Fixed" : "Flexible"}
                    </button>
                    <button className="icon-btn danger" onClick={() => remove(c._id)}><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            }) : <div className="mini-empty">No categories yet.</div>}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}