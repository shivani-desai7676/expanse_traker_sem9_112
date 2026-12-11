import React, { useCallback, useEffect, useState } from "react";
import { BellRing, History, IndianRupee, LogOut, Receipt, Search, ShieldCheck, UserCheck, Users, UserX, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import adminApi from "../services/adminApi";
import "./AdminDashboard.css";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

const fmt = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

const monthName = (y, m) =>
  new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

const getReminderStatus = (reminder, now = Date.now()) => {
  if (reminder.status === "paid") return "paid";
  return new Date(reminder.dueDate).getTime() < now ? "overdue" : "upcoming";
};

const activitySummary = (details) => {
  if (details?.event) return details.event;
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

const activityActionLabel = (action) =>
  action === "password_reset" ? "Password reset" : action;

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
  const [paymentReminders, setPaymentReminders] = useState([]);
  const [filter, setFilter] = useState("all"); // all | online | offline
  const [userSearch, setUserSearch] = useState("");
  const [budgetFilter, setBudgetFilter] = useState("all");
  const [reminderFilter, setReminderFilter] = useState("all");
  const [reminderSort, setReminderSort] = useState("due-asc");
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
      const [s, u, logs, reminders] = await Promise.all([
        adminApi.get("/admin/stats"),
        adminApi.get("/admin/users"),
        adminApi.get("/admin/activity-logs"),
        adminApi.get("/admin/payment-reminders"),
      ]);
      setStats(s.data);
      setUserData(u.data);
      setActivityLogs(logs.data);
      setPaymentReminders(reminders.data);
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

  const normalizedUserSearch = userSearch.trim().toLowerCase();
  const users = (userData?.users || []).filter((u) => {
    const matchesStatus = filter === "all" || u.status === filter;
    const matchesSearch = !normalizedUserSearch ||
      u.name.toLowerCase().includes(normalizedUserSearch) ||
      u.email.toLowerCase().includes(normalizedUserSearch);
    const needsBudgetAttention = u.budgetAmount !== null &&
      u.budgetAmount > 0 &&
      u.monthSpent / u.budgetAmount >= 0.9;
    return matchesStatus &&
      matchesSearch &&
      (budgetFilter === "all" || needsBudgetAttention);
  });
  const now = Date.now();
  const remindersWithStatus = paymentReminders.map((reminder) => ({
    ...reminder,
    displayStatus: getReminderStatus(reminder, now)
  }));
  const reminderCounts = {
    all: remindersWithStatus.length,
    upcoming: remindersWithStatus.filter((reminder) => reminder.displayStatus === "upcoming").length,
    overdue: remindersWithStatus.filter((reminder) => reminder.displayStatus === "overdue").length,
    paid: remindersWithStatus.filter((reminder) => reminder.displayStatus === "paid").length
  };
  const visibleReminders = remindersWithStatus
    .filter((reminder) => reminderFilter === "all" || reminder.displayStatus === reminderFilter)
    .sort((a, b) => {
      const difference = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      return reminderSort === "due-desc" ? -difference : difference;
    });
  const monthlyTrends = stats?.monthlyTrends || [];
  const maxMonthlyExpense = Math.max(1, ...monthlyTrends.map((month) => month.expenseAmount));
  const maxMonthlyUsers = Math.max(1, ...monthlyTrends.map((month) => month.newUsers));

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

        <section className="admin-panel trend-panel">
          <div className="admin-panel-head">
            <h3>Monthly trends · last 6 months</h3>
          </div>
          {!stats ? <p className="admin-note">Loading monthly trends...</p> : (
            <div className="trend-grid">
              <div className="trend-chart">
                <h4>Expense amount</h4>
                <div className="trend-bars" role="list" aria-label="Monthly expense totals">
                  {monthlyTrends.map((month) => (
                    <div
                      className="trend-column"
                      key={`${month.year}-${month.month}`}
                      role="listitem"
                      aria-label={`${monthName(month.year, month.month)}: ${money(month.expenseAmount)}`}
                    >
                      <span className="trend-value">{money(month.expenseAmount)}</span>
                      <div className="trend-bar-track">
                        <div
                          className="trend-bar expenses"
                          style={{ height: `${(month.expenseAmount / maxMonthlyExpense) * 100}%` }}
                        />
                      </div>
                      <small>{monthName(month.year, month.month)}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div className="trend-chart">
                <h4>New users</h4>
                <div className="trend-bars" role="list" aria-label="Monthly new user totals">
                  {monthlyTrends.map((month) => (
                    <div
                      className="trend-column"
                      key={`${month.year}-${month.month}`}
                      role="listitem"
                      aria-label={`${monthName(month.year, month.month)}: ${month.newUsers} new users`}
                    >
                      <span className="trend-value">{month.newUsers}</span>
                      <div className="trend-bar-track">
                        <div
                          className="trend-bar new-users"
                          style={{ height: `${(month.newUsers / maxMonthlyUsers) * 100}%` }}
                        />
                      </div>
                      <small>{monthName(month.year, month.month)}</small>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <h3>Registered users</h3>
            <div className="admin-user-controls">
              <label className="admin-search">
                <Search size={16} />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                  placeholder="Search name or email"
                  aria-label="Search users by name or email"
                />
              </label>
              <select
                className="admin-select"
                value={budgetFilter}
                onChange={(event) => setBudgetFilter(event.target.value)}
                aria-label="Filter users by budget status"
              >
                <option value="all">All budgets</option>
                <option value="attention">Near or over budget</option>
              </select>
            </div>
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
                <tr><td colSpan="8">{userData ? "No users match these filters." : "Loading..."}</td></tr>
              )}
            </tbody>
          </table>
          <p className="admin-note">Click a user to see their expenses. Auto-refreshes every 15 seconds.</p>
        </section>

        <section className="admin-panel activity-panel">
          <div className="admin-panel-head">
            <h3><BellRing size={18} /> Payment reminders</h3>
            <div className="admin-filters reminder-filters">
              {["all", "upcoming", "overdue", "paid"].map((status) => (
                <button
                  key={status}
                  className={reminderFilter === status ? "active" : ""}
                  onClick={() => setReminderFilter(status)}
                >
                  {status === "all" ? "All" : status[0].toUpperCase() + status.slice(1)} ({reminderCounts[status]})
                </button>
              ))}
              <select
                className="admin-select"
                value={reminderSort}
                onChange={(event) => setReminderSort(event.target.value)}
                aria-label="Sort reminders by due date"
              >
                <option value="due-asc">Due date: earliest</option>
                <option value="due-desc">Due date: latest</option>
              </select>
            </div>
          </div>
          <div className="activity-table">
            <table>
              <thead>
                <tr><th>Student</th><th>Email</th><th>Payment</th><th>Amount</th><th>Due date</th><th>Status</th><th>Notes</th></tr>
              </thead>
              <tbody>
                {visibleReminders.length ? visibleReminders.map((reminder) => (
                  <tr key={reminder._id}>
                    <td>{reminder.userId?.name || "User not found"}</td>
                    <td>{reminder.userId?.email || "—"}</td>
                    <td>{reminder.title}</td>
                    <td>{money(reminder.amount)}</td>
                    <td>{fmt(reminder.dueDate)}</td>
                    <td><span className={`reminder-status ${reminder.displayStatus}`}>{reminder.displayStatus}</span></td>
                    <td>{reminder.notes || "—"}</td>
                  </tr>
                )) : (
                  <tr><td colSpan="7">No payment reminders found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="admin-note">Shows payment reminders created by all students. Auto-refreshes every 15 seconds.</p>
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
                    <td><span className={`activity-action ${log.action}`}>{activityActionLabel(log.action)}</span></td>
                    <td>{log.entityType}</td>
                    <td>{activitySummary(log.details)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan="5">No activity recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="admin-note">Shows expense and category changes plus account registration, sign-in, sign-out, and password-reset events. Auto-refreshes every 15 seconds.</p>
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
                                  <td><span className={`activity-action ${log.action}`}>{activityActionLabel(log.action)}</span></td>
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