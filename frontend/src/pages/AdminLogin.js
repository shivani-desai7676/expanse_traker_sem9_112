import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, LockKeyhole, RefreshCw, ShieldCheck, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import adminApi from "../services/adminApi";
import "./Auth.css";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [captcha, setCaptcha] = useState({ id: "", svg: "" });
  const [captchaInput, setCaptchaInput] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const loadCaptcha = useCallback(async () => {
    try {
      const res = await adminApi.get("/admin/captcha");
      setCaptcha(res.data);
      setCaptchaInput("");
    } catch {
      setError("Cannot load CAPTCHA. Is the backend running?");
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!username || !password || !captchaInput) {
      return setError("Please enter username, password and CAPTCHA.");
    }

    try {
      setLoading(true);
      const res = await adminApi.post("/admin/login", {
        username,
        password,
        captchaId: captcha.id,
        captcha: captchaInput,
      });

      localStorage.setItem("adminToken", res.data.token);
      localStorage.setItem("admin", JSON.stringify(res.data.admin || {}));
      setMessage("Login successful. Redirecting...");
      setTimeout(() => navigate("/admin/dashboard", { replace: true }), 500);
    } catch (err) {
      setError(err.response?.data?.message || "Cannot connect to server.");
      loadCaptcha(); // captcha is one-time, always get a new one after a failed try
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-left">
          <div className="auth-brand">
            <span><ShieldCheck size={20} /></span>ExpenseLy Admin
          </div>
          <div className="left-content">
            <div className="expense-icon"><ShieldCheck size={44} /></div>
            <h1>Admin portal.</h1>
            <p>Sign in with your administrator credentials to manage the student expense tracker.</p>
          </div>
        </div>

        <div className="auth-right">
          <h2>Admin sign in</h2>
          <p className="subtitle">Authorized administrators only.</p>

          <form onSubmit={submit}>
            <div className="input-group">
              <span><User size={17} /></span>
              <input
                type="text"
                placeholder="Username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="input-group">
              <span><LockKeyhole size={17} /></span>
              <input
                type="password"
                placeholder="Password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="captcha-row">
              <div className="captcha">
                {captcha.svg && (
                  <img
                    alt="CAPTCHA"
                    height="45"
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`}
                  />
                )}
              </div>
              <button type="button" className="refresh-btn" onClick={loadCaptcha} aria-label="Refresh CAPTCHA">
                <RefreshCw size={18} />
              </button>
            </div>

            <input
              className="captcha-input"
              type="text"
              placeholder="Enter the CAPTCHA"
              autoComplete="off"
              value={captchaInput}
              onChange={(e) => setCaptchaInput(e.target.value)}
            />

            {error && <div className="error-message">{error}</div>}
            {message && <div className="success-message">{message}</div>}

            <button className="main-btn" disabled={loading}>
              {loading ? "Signing in..." : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="bottom-text">
            Need an admin account?
            <span className="link" onClick={() => navigate("/admin/register")}>Sign up</span>
          </p>
        </div>
      </div>
    </div>
  );
}