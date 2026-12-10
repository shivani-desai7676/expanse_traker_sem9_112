import React, { useEffect, useState } from "react";
import { ArrowRight, BarChart3, LockKeyhole, Mail, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Auth.css";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("token")) navigate("/dashboard", { replace: true });
  }, [navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email || !password) return setError("Please enter email and password.");

    try {
      setLoading(true);
      const r = await api.post("/auth/login", { email, password });

      if (!r.data.token) return setError("Login failed. Token was not received.");

      localStorage.setItem("token", r.data.token);
      localStorage.setItem("user", JSON.stringify(r.data.user || {}));
      setMessage("Login successful. Redirecting...");
      setTimeout(() => navigate("/dashboard", { replace: true }), 500);
    } catch (e) {
      setError(e.response?.data?.message || "Cannot connect to server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-left">
          <div className="auth-brand">
            <span><Wallet size={20} /></span>ExpenseLy
          </div>
          <div className="left-content">
            <div className="expense-icon"><BarChart3 size={44} /></div>
            <h1>Welcome back.</h1>
            <p>Keep your student spending organized, understand your habits and stay close to your budget.</p>
          </div>
        </div>

        <div className="auth-right">
          <h2>Sign in</h2>
          <p className="subtitle">Access your student expense dashboard.</p>

          <form onSubmit={submit}>
            <div className="input-group">
              <span><Mail size={17} /></span>
              <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="input-group">
              <span><LockKeyhole size={17} /></span>
              <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            {/* NEW: forgot password link */}
            <div style={{ textAlign: "right", marginTop: "-4px", marginBottom: "12px" }}>
              <span className="link" onClick={() => navigate("/forgot-password")}>Forgot password?</span>
            </div>

            {error && <div className="error-message">{error}</div>}
            {message && <div className="success-message">{message}</div>}

            <button className="main-btn" disabled={loading}>
              {loading ? "Signing in..." : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="bottom-text">
            Don't have an account?
            <span className="link" onClick={() => navigate("/register")}>Create one</span>
          </p>
        </div>
      </div>
    </div>
  );
}