import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, KeyRound, LockKeyhole, RefreshCw, ShieldCheck, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import adminApi from "../services/adminApi";
import "./Auth.css";

export default function AdminRegister() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [secretCode, setSecretCode] = useState("");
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

    if (!username || !password || !secretCode || !captchaInput) {
      return setError("Please fill in all fields.");
    }
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");

    try {
      setLoading(true);
      await adminApi.post("/admin/register", {
        username,
        password,
        secretCode,
        captchaId: captcha.id,
        captcha: captchaInput,
      });
      setMessage("Admin account created. Redirecting to sign in...");
      setTimeout(() => navigate("/admin/login", { replace: true }), 1200);
    } catch (err) {
      setError(err.response?.data?.message || "Cannot connect to server.");
      loadCaptcha();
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
            <h1>Create admin.</h1>
            <p>Register a new administrator. You need the admin secret code to continue.</p>
          </div>
        </div>

        <div className="auth-right">
          <h2>Admin sign up</h2>
          <p className="subtitle">Authorized administrators only.</p>

          <form onSubmit={submit}>
            <div className="input-group">
              <span><User size={17} /></span>
              <input type="text" placeholder="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="input-group">
              <span><LockKeyhole size={17} /></span>
              <input type="password" placeholder="Password (min 8 characters)" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="input-group">
              <span><LockKeyhole size={17} /></span>
              <input type="password" placeholder="Confirm password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <div className="input-group">
              <span><KeyRound size={17} /></span>
              <input type="password" placeholder="Admin secret code" autoComplete="off" value={secretCode} onChange={(e) => setSecretCode(e.target.value)} />
            </div>

            <div className="captcha-row">
              <div className="captcha">
                {captcha.svg && (
                  <img alt="CAPTCHA" height="45" src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`} />
                )}
              </div>
              <button type="button" className="refresh-btn" onClick={loadCaptcha} aria-label="Refresh CAPTCHA">
                <RefreshCw size={18} />
              </button>
            </div>
            <input className="captcha-input" type="text" placeholder="Enter the CAPTCHA" autoComplete="off" value={captchaInput} onChange={(e) => setCaptchaInput(e.target.value)} />

            {error && <div className="error-message">{error}</div>}
            {message && <div className="success-message">{message}</div>}

            <button className="main-btn" disabled={loading}>
              {loading ? "Creating..." : <>Create admin <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="bottom-text">Already an admin?<span className="link" onClick={() => navigate("/admin/login")}>Sign in</span></p>
        </div>
      </div>
    </div>
  );
}