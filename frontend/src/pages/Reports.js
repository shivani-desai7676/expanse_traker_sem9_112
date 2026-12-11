import React, { useEffect, useMemo, useState } from "react";
import { Download, FileText } from "lucide-react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./Reports.css";

const currentMonth = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const expenseDate = (value) => new Date(value).toLocaleString("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export default function Reports() {
  const [month, setMonth] = useState(currentMonth);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadExpenses = async () => {
      try {
        const response = await api.get("/expenses");
        setExpenses(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load expenses for the report.");
      } finally {
        setLoading(false);
      }
    };
    loadExpenses();
  }, []);

  const selectedDate = month ? new Date(`${month}-01T00:00:00`) : new Date();
  const monthLabel = selectedDate.toLocaleString("en-IN", { month: "long", year: "numeric" });
  const monthExpenses = useMemo(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    return expenses
      .filter((expense) => {
        const date = new Date(expense.date);
        return date.getFullYear() === year && date.getMonth() + 1 === monthNumber;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [expenses, month]);

  const total = monthExpenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const categories = useMemo(() => {
    const totals = new Map();
    monthExpenses.forEach((expense) => {
      const name = expense.category?.name || "Other";
      totals.set(name, (totals.get(name) || 0) + Number(expense.amount || 0));
    });
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const exportCsv = () => {
    const rows = [
      ["Date", "Category", "Description", "Amount (INR)"],
      ...monthExpenses.map((expense) => [
        expenseDate(expense.date),
        expense.category?.name || "Other",
        expense.description || "",
        Number(expense.amount || 0).toFixed(2)
      ]),
      ["", "", "Total", total.toFixed(2)]
    ];
    const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `expense-report-${month}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <AppLayout>
      <div className="page-intro report-controls">
        <div>
          <h2>Monthly Expense Reports</h2>
          <p>Review and export your expenses for a selected month.</p>
        </div>
        <div className="report-actions">
          <label className="report-month-field">
            <span>Report month</span>
            <input type="month" value={month} onChange={(event) => {
              if (event.target.value) setMonth(event.target.value);
            }} />
          </label>
          <button type="button" className="secondary-btn" onClick={exportCsv} disabled={loading}>
            <Download size={15} /> Export CSV
          </button>
          <button type="button" className="primary-btn" onClick={() => window.print()} disabled={loading}>
            <FileText size={15} /> Print / Save PDF
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error report-controls">{error}</div>}

      <section className="report-print-area">
        <header className="report-print-header">
          <h1>Expense report</h1>
          <p>{monthLabel}</p>
        </header>

        {loading ? (
          <div className="card empty-state">Loading expenses...</div>
        ) : (
          <>
            <section className="report-summary-grid">
              <div className="card report-summary-card"><span>Total spent</span><strong>{money(total)}</strong></div>
              <div className="card report-summary-card"><span>Transactions</span><strong>{monthExpenses.length}</strong></div>
              <div className="card report-summary-card"><span>Categories used</span><strong>{categories.length}</strong></div>
            </section>

            {categories.length > 0 && (
              <section className="card report-category-card">
                <h3>Category breakdown</h3>
                <div className="report-category-list">
                  {categories.map(([name, amount]) => (
                    <div className="report-category-row" key={name}>
                      <span>{name}</span><strong>{money(amount)}</strong>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="card report-table-card">
              <h3>Transactions for {monthLabel}</h3>
              {monthExpenses.length === 0 ? (
                <div className="empty-state">No expenses recorded for this month.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead>
                    <tbody>
                      {monthExpenses.map((expense) => (
                        <tr key={expense._id}>
                          <td>{expenseDate(expense.date)}</td>
                          <td>{expense.category?.name || "Other"}</td>
                          <td>{expense.description || "—"}</td>
                          <td><strong>{money(expense.amount)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot><tr><td colSpan="3">Total</td><td><strong>{money(total)}</strong></td></tr></tfoot>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </section>
      <p className="report-pdf-hint report-controls">For a PDF, choose “Save as PDF” in the print dialog.</p>
    </AppLayout>
  );
}
