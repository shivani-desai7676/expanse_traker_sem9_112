import React from "react";
import api from "../services/api";
import NotificationBell from "./NotificationBell";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, PlusCircle, ReceiptText, Tags, WalletCards,
  LogOut, Menu, X, Wallet, UserCircle, PiggyBank, BellRing, FileText
} from "lucide-react";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/add-expense", label: "Add Expense", icon: PlusCircle },
  { to: "/my-expenses", label: "My Expenses", icon: ReceiptText },
  { to: "/categories", label: "Categories", icon: Tags },
  { to: "/budget", label: "Budget", icon: WalletCards },
  { to: "/savings", label: "Savings", icon: PiggyBank },
  { to: "/payment-reminders", label: "Payment Reminders", icon: BellRing },
  { to: "/reports", label: "Monthly Reports", icon: FileText },
];

export default function AppLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = React.useState(false);
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const name = user?.name || "Student";

    // Tell the server this user is still online (admin dashboard uses it)
  React.useEffect(() => {
    const ping = () => api.post("/auth/ping").catch(() => {});
    ping();
    const id = setInterval(ping, 60000);
    return () => clearInterval(id);
  }, []);

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch (e) { /* ignore, still log out */ }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const title = location.pathname === "/dashboard" ? "Dashboard" :
    location.pathname === "/add-expense" ? "Add Expense" :
    location.pathname === "/my-expenses" ? "My Expenses" :
    location.pathname === "/categories" ? "Categories" :
    location.pathname === "/budget" ? "Budget" :
    location.pathname === "/savings" ? "Savings" : "Dashboard";
  const pageTitle = location.pathname === "/payment-reminders" ? "Payment Reminders" :
    location.pathname === "/reports" ? "Monthly Reports" : title;

  return (
    <div className="app-shell">
      <button className="mobile-menu" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Wallet size={22} /></div>
          <div><strong>ExpenseLy</strong><span>Student finance</span></div>
          <button className="sidebar-close" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <div className="sidebar-section-label">MAIN MENU</div>
        <nav className="side-nav">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
              <Icon size={19} strokeWidth={2} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-tip"><span>Small steps</span><strong>make big dreams possible.</strong><div>♥</div></div>
        <button className="side-link logout-link" onClick={logout}><LogOut size={19} /><span>Logout</span></button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><div className="mobile-brand">ExpenseLy</div><span className="page-kicker">STUDENT EXPENSE TRACKER</span><h1>{pageTitle}</h1></div>
<div className="topbar-right">
  <NotificationBell />
  <div className="topbar-user"><div className="avatar"><UserCircle size={30} /></div><div><strong>{name}</strong><span>Student account</span></div></div>
</div>        </header>
        <div className="content-area">{children}</div>
      </main>
    </div>
  );
}
