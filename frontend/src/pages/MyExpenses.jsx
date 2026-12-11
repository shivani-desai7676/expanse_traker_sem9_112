import React, { useEffect, useState } from "react";
import { Pencil, Search, Trash2, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api from "../services/api";

const money = (n) => `₹${Number(n||0).toLocaleString("en-IN")}`;
const iconFor = (name="") => name.toLowerCase().includes("food") ? "🍴" : name.toLowerCase().includes("travel") ? "🚌" : name.toLowerCase().includes("shop") ? "🛍️" : "💳";
const toLocalDateTime = (value) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function MyExpenses(){
  const [expenses,setExpenses]=useState([]); const [categories,setCategories]=useState([]); const [query,setQuery]=useState(""); const [error,setError]=useState(""); const [message,setMessage]=useState(""); const [searchParams,setSearchParams]=useSearchParams(); const [editing,setEditing]=useState(null);
  const load=async()=>{try{const [e,c]=await Promise.all([api.get("/expenses"),api.get("/categories")]);setExpenses(e.data||[]);setCategories(c.data||[]);}catch(err){setError(err.response?.data?.message||"Unable to load expenses.")}};
  useEffect(()=>{load()},[]);
  useEffect(()=>{const id=searchParams.get("edit");if(id&&expenses.length){const found=expenses.find(e=>e._id===id);if(found)setEditing(found)}},[searchParams,expenses]);
  const filtered=expenses.filter(e=>`${e.category?.name||""} ${e.description||""}`.toLowerCase().includes(query.toLowerCase()));
  const remove=async(id)=>{setMessage("");setError("");try{await api.delete(`/expenses/${id}`);setExpenses(x=>x.filter(e=>e._id!==id));setMessage("Expense deleted.")}catch(e){setError(e.response?.data?.message||"Unable to delete expense.")}};
  const save=async(e)=>{e.preventDefault();try{const r=await api.put(`/expenses/${editing._id}`,{category:editing.category._id||editing.category,amount:Number(editing.amount),description:editing.description,date:new Date(editing.date).toISOString()});setExpenses(x=>x.map(item=>item._id===editing._id?(r.data.expense||{...item,...editing}):item));setEditing(null);setSearchParams({});}catch(e){setError(e.response?.data?.message||"Unable to update expense.")}};
  return <AppLayout><div className="page-intro"><div><h2>My Expenses</h2><p>Review, edit and remove your recorded expenses.</p></div><div className="search-box"><Search size={16}/><input placeholder="Search expenses..." value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
  {message&&<div className="alert alert-success">{message}</div>}
  {error&&<div className="alert alert-error">{error}</div>}
  <div className="card table-card"><div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{filtered.length?filtered.map(e=><tr key={e._id}><td>{new Date(e.date).toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</td><td><span className="badge">{iconFor(e.category?.name)} {e.category?.name||"Other"}</span></td><td>{e.description||"—"}</td><td><strong>{money(e.amount)}</strong></td><td><div className="row-actions"><button className="icon-btn" onClick={()=>{setEditing(e);setSearchParams({edit:e._id})}}><Pencil size={15}/></button><button className="icon-btn danger" onClick={()=>remove(e._id)}><Trash2 size={15}/></button></div></td></tr>):<tr><td colSpan="5"><div className="empty-state">No matching expenses found.</div></td></tr>}</tbody></table></div></div>
  {editing&&<div className="modal-backdrop"><div className="edit-modal card"><div className="modal-head"><div><h3>Edit Expense</h3><p>Update the selected expense.</p></div><button className="icon-btn" onClick={()=>{setEditing(null);setSearchParams({})}}><X size={17}/></button></div><form onSubmit={save}><div className="form-grid"><div className="field"><label>Category</label><select value={editing.category?._id||editing.category} onChange={e=>setEditing({...editing,category:e.target.value})}>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></div><div className="field"><label>Amount (₹)</label><input type="number" min="1" value={editing.amount} onChange={e=>setEditing({...editing,amount:e.target.value})}/></div><div className="field"><label>Date and time</label><input type="datetime-local" value={typeof editing.date === "string" && editing.date.length === 16 ? editing.date : toLocalDateTime(editing.date)} onChange={e=>setEditing({...editing,date:e.target.value})} required /></div><div className="field full"><label>Description</label><textarea value={editing.description||""} onChange={e=>setEditing({...editing,description:e.target.value})}/></div></div><div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>{setEditing(null);setSearchParams({})}}>Cancel</button><button className="primary-btn">Save changes</button></div></form></div></div>}
  </AppLayout>;
}
