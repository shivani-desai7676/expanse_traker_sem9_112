import React, { useCallback, useEffect, useState } from "react";
import { History, IndianRupee, LogOut, Receipt, ShieldCheck, UserCheck, Users, UserX, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import adminApi from "../services/adminApi";
import "./AdminDashboard.css";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

const fmt = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

const monthName = (y, m) =>
  new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

const activitySummary = (details) => {
  const describe = (item) => {
    if (!item) return "";
    return [item.category, money(item.amount), item.description].filter(Boolean).join(" · ");
  };
  if (details?.before || details?.after) {
    return `Before: ${describe(details.before)} | After: ${describe(details.after)}`;
  }
  if (details?.name) return details.name;
  return describe(details) || "—";
};

// Status text + colour for one month row
const monthStatus = (r) => {
  if (r.budget === null) return { text: "No budget set", cls: "none" };
  if (r.difference > 0) {
    return {
      text: `Over by ${money(r.difference)} (${Math.round((r.difference / r.budget) * 100)}% over)`,
      cls: "over",
    };
  }
  if (r.difference === 0) return { text: "Budget fully used", cls: "full" };
  return {
    text: `${money(-r.difference)} left (${r.percent}% used)`,
    cls: r.percent >= 90 ? "high" : "",
  };
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [userData, setUserData] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [filter, setFilter] = useState("all"); // all | online | offline
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null); // one user's expenses
  const [detailLoading, setDetailLoading] = useState(false);
  const [monthKey, setMonthKey] = useState(null); // selected month in the popup
  const [showUserLog, setShowUserLog] = useState(false);
  const admin = JSON.parse(localStorage.getItem("admin") || "null");

  const logout = useCallback(() => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");
    navigate("/admin/login", { replace: true });
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const [s, u, logs] = await Promise.all([
        adminApi.get("/admin/stats"),
        adminApi.get("/admin/users"),
        adminApi.get("/admin/activity-logs"),
      ]);
      setStats(s.data);
      setUserData(u.data);
      setActivityLogs(logs.data);
      setError("");
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) return logout();
      setError(err.response?.data?.message || "Unable to load dashboard data.");
    }
  }, [logout]);

  const openUser = async (u) => {
    setMonthKey(null);
    setShowUserLog(false);
    setDetail({ user: u, expenses: [], months: [], byCategory: [], totalAmount: 0, count: 0 });
    setDetailLoading(true);
    try {
      const res = await adminApi.get(`/admin/users/${u._id}/expenses`);
      setDetail(res.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load this user's expenses.");
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  // Load now, then refresh every 15 seconds so online/offline stays live
  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  const users = (userData?.users || []).filter((u) => filter === "all" || u.status === filter);

  // Expenses shown in the popup (all, or only the clicked month)
  const shownExpenses = (detail?.expenses || []).filter((e) => {
    if (!monthKey) return true;
    const d = new Date(e.date);
    return `${d.getFullYear()}-${d.getMonth() + 1}` === monthKey;
  });
  const selectedMonth = (detail?.months || []).find((r) => r.key === monthKey);

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-title"><ShieldCheck size={22} /> Admin Dashboard</div>
        <div className="admin-user">
          <span>Welcome, {admin?.username || "admin"}</span>
          <button onClick={logout}><LogOut size={16} /> Logout</button>
        </div>
      </header>

      <main className="admin-main">
        {error && <div className="admin-error">{error}</div>}

        <section className="admin-cards">
          <div className="admin-card">
            <Users size={22} />
            <p>Total Users</p>
            <h2>{stats ? stats.totalUsers : "..."}</h2>
          </div>
          <div className="admin-card online">
            <UserCheck size={22} />
            <p>Currently Logged In</p>
            <h2>{userData ? userData.online : "..."}</h2>
          </div>
          <div className="admin-card offline">
            <UserX size={22} />
            <p>Logged Out</p>
            <h2>{userData ? userData.offline : "..."}</h2>
          </div>
          <div className="admin-card">
            <Receipt size={22} />
            <p>Total Expenses</p>
            <h2>{stats ? stats.totalExpenses : "..."}</h2>
          </div>
          <div className="admin-card">
            <IndianRupee size={22} />
            <p>Total Amount Tracked</p>
            <h2>{stats ? Number(stats.totalAmount).toLocaleString("en-IN") : "..."}</h2>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <h3>Registered users</h3>
            <div className="admin-filters">
              {["all", "online", "offline"].map((f) => (
                <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
                  {f === "all" ? "All" : f === "online" ? "Logged in" : "Logged out"}
                </button>
              ))}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Status</th>
                <th>Last login</th><th>Last logout</th><th>Total spent</th><th>Budget used</th><th>Expenses</th>
              </tr>
            </thead>
            <tbody>
              {users.length ? (
                users.map((u) => (
                  <tr key={u._id} className="user-row" onClick={() => openUser(u)}>
                    <td className="user-name">{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <span className={`status-badge ${u.status}`}>
                        {u.status === "online" ? "Logged in" : "Logged out"}
                      </span>
                    </td>
                    <td>{fmt(u.lastLoginAt)}</td>
                    <td>{fmt(u.lastLogoutAt)}</td>
                    <td>{money(u.totalSpent)}</td>
                    <td>
                      {u.budgetAmount === null ? (
                        <span className="budget-none">No budget set</span>
                      ) : (
                        <span
                          className={`budget-badge ${
                            u.monthSpent > u.budgetAmount ? "over"
                            : u.monthSpent === u.budgetAmount ? "full"
                            : u.budgetPercent >= 90 ? "high" : ""
                          }`}
                        >
                          {u.monthSpent > u.budgetAmount
                            ? `Over by ${money(u.monthSpent - u.budgetAmount)} (${Math.round(((u.monthSpent - u.budgetAmount) / u.budgetAmount) * 100)}% over)`
                            : u.monthSpent === u.budgetAmount
                            ? "Budget fully used"
                            : u.budgetPercent >= 90
                            ? `${u.budgetPercent}% used, near limit`
                            : `${u.budgetPercent}% used`}
                        </span>
                      )}
                    </td>
                    <td>
                      <button className="view-btn">View ({u.expenseCount})</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="8">{userData ? "No users found." : "Loading..."}</td></tr>
              )}
            </tbody>
          </table>
          <p className="admin-note">Click a user to see their expenses. Auto-refreshes every 15 seconds.</p>
        </section>

        <section className="admin-panel activity-panel">
          <div className="admin-panel-head">
            <h3><History size={18} /> Recent activity (latest 100)</h3>
          </div>
          <div className="activity-table">
            <table>
              <thead>
                <tr><th>Date and time</th><th>User</th><th>Action</th><th>Type</th><th>Details</th></tr>
              </thead>
              <tbody>
                {activityLogs.length ? activityLogs.map((log) => (
                  <tr key={log._id}>
                    <td>{fmt(log.createdAt)}</td>
                    <td>{log.actorName}</td>
                    <td><span className={`activity-action ${log.action}`}>{log.action}</span></td>
                    <td>{log.entityType}</td>
                    <td>{activitySummary(log.details)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan="5">No activity recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="admin-note">Shows category and expense create, update, and delete events. Auto-refreshes every 15 seconds.</p>
        </section>

        {detail && (
          <div className="admin-modal-bg" onClick={() => setDetail(null)}>
            <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-head">
                <div>
                  <h3>{detail.user.name}'s expenses</h3>
                  <span>{detail.user.email}</span>
                </div>
                <div className="modal-head-actions">
                  <button
                    className="user-log-btn"
                    onClick={() => setShowUserLog((value) => !value)}
                  >
                    {showUserLog ? "Hide user log" : "View user log"}
                  </button>
                  <button className="close-btn" onClick={() => setDetail(null)} aria-label="Close"><X size={18} /></button>
                </div>
              </div>

              {detailLoading ? (
                <p>Loading...</p>
              ) : (
                <>
                  {showUserLog && (
                    <div className="user-log-section">
                      <h4 className="detail-title">User login log</h4>
                      <div className="detail-table">
                        <table>
                          <thead>
                            <tr><th>Status</th><th>Last login</th><th>Last logout</th><th>Last seen</th></tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>
                                <span className={`status-badge ${detail.user.status === "online" ? "online" : "offline"}`}>
                                  {detail.user.status === "online" ? "Logged in" : "Logged out"}
                                </span>
                              </td>
                              <td>{fmt(detail.user.lastLoginAt)}</td>
                              <td>{fmt(detail.user.lastLogoutAt)}</td>
                              <td>{fmt(detail.user.lastSeenAt)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <h4 className="detail-title">Create, update and delete activity</h4>
                      <div className="detail-table user-action-log">
                        <table>
                          <thead>
                            <tr><th>Date and time</th><th>Action</th><th>Type</th><th>Details</th></tr>
                          </thead>
                          <tbody>
                            {detail.activityLogs?.length ? (
                              detail.activityLogs.map((log) => (
                                <tr key={log._id}>
                                  <td>{fmt(log.createdAt)}</td>
                                  <td><span className={`activity-action ${log.action}`}>{log.action}</span></td>
                                  <td>{log.entityType}</td>
                                  <td>{activitySummary(log.details)}</td>
                                </tr>
                              ))
                            ) : (
                              <tr><td colSpan="4">No activity recorded yet.</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="detail-summary">
                    <div><p>Total spent (all months)</p><strong>{money(detail.totalAmount)}</strong></div>
                    <div><p>Number of expenses</p><strong>{detail.count}</strong></div>
                  </div>

                  {/* ---------- MONTH-WISE SUMMARY ---------- */}
                  <h4 className="detail-title">Month-wise summary</h4>
                  <div className="detail-table">
                    <table>
                      <thead>
                        <tr><th>Month</th><th>Budget</th><th>Spent</th><th>Status</th><th>Expenses</th></tr>
                      </thead>
                      <tbody>
                        {(detail.months || []).length ? (
                          detail.months.map((r) => {
                            const st = monthStatus(r);
                            return (
                              <tr
                                key={r.key}
                                className={`month-row ${monthKey === r.key ? "selected" : ""}`}
                                onClick={() => setMonthKey(monthKey === r.key ? null : r.key)}
                              >
                                <td>{monthName(r.year, r.month)}</td>
                                <td>{r.budget === null ? "—" : money(r.budget)}</td>
                                <td>{money(r.spent)}</td>
                                <td><span className={`budget-badge ${st.cls}`}>{st.text}</span></td>
                                <td>{r.count}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr><td colSpan="5">No monthly data yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <p className="admin-note">Click a month to see only that month's expenses.</p>

                  {/* ---------- USER CATEGORIES ---------- */}
                  <h4 className="detail-title">Category types</h4>
                  {detail.categoryTypes?.length > 0 ? (
                    <div className="cat-chips">
                      {detail.categoryTypes.map((category) => (
                        <span
                          key={category.name}
                          className={category.type === "Fixed" ? "cat-fixed" : "cat-flexible"}
                        >
                          {category.name} — {category.type}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="admin-note">No categories available.</p>
                  )}

                  <h4 className="detail-title">Categories created by this user</h4>
                  {detail.addedCategories?.length > 0 ? (
                    <div className="cat-chips">
                      {detail.addedCategories.map((name) => (
                        <span key={name}>{name}</span>
                      ))}
                    </div>
                  ) : (
                    <div className="cat-chips">
                      <span className="cat-empty">No categories added by this user</span>
                    </div>
                  )}

                  {/* ---------- CATEGORY CHIPS ---------- */}
                  {detail.byCategory.length > 0 && (
                    <div className="cat-chips">
                      {detail.byCategory.map((c) => (
                        <span key={c.name}>{c.name}: {money(c.total)}</span>
                      ))}
                    </div>
                  )}

                  {/* ---------- EXPENSE LIST ---------- */}
                  <div className="detail-list-head">
                    <h4 className="detail-title">
                      {selectedMonth ? `Expenses: ${monthName(selectedMonth.year, selectedMonth.month)}` : "All expenses"}
                    </h4>
                    {monthKey && (
                      <button className="show-all-btn" onClick={() => setMonthKey(null)}>Show all</button>
                    )}
                  </div>

                  <div className="detail-table">
                    <table>
                      <thead>
                        <tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr>
                      </thead>
                      <tbody>
                        {shownExpenses.length ? (
                          shownExpenses.map((e) => (
                            <tr key={e._id}>
                              <td>{new Date(e.date).toLocaleDateString("en-IN")}</td>
                              <td>{e.category}</td>
                              <td>{e.description || "—"}</td>
                              <td>{money(e.amount)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr><td colSpan="4">No expenses to show.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}