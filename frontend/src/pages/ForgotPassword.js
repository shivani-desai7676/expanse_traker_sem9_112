import React, { useState } from "react";
import { ArrowRight, KeyRound, LockKeyhole, Mail, RefreshCw, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Auth.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1 = email, 2 = new password + captcha
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaSvg, setCaptchaSvg] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const loadCaptcha = async () => {
    try {
      const r = await api.get("/auth/forgot-password/captcha");
      setCaptchaId(r.data.id);
      setCaptchaSvg(r.data.svg);
      setCaptcha("");
    } catch (e) {
      setError("Could not load CAPTCHA. Please try again.");
    }
  };

  // STEP 1: check email format + registered user
  const verifyEmail = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const cleanEmail = email.trim();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return setError("Invalid email format.");
    }

    try {
      setLoading(true);
      const r = await api.post("/auth/forgot-password/verify-email", { email: cleanEmail });
      setResetToken(r.data.resetToken);
      setStep(2);
      setMessage("Email verified. Enter your new password.");
      loadCaptcha();
    } catch (err) {
      setError(err.response?.data?.message || "Cannot connect to server.");
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: new password + captcha
  const resetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!newPassword || !confirmPassword || !captcha) {
      return setError("Please fill all fields including the CAPTCHA.");
    }
    if (newPassword !== confirmPassword) {
      return setError("Passwords do not match.");
    }

    try {
      setLoading(true);
      const r = await api.post("/auth/forgot-password/reset", {
        resetToken,
        newPassword,
        confirmPassword,
        captchaId,
        captcha,
      });
      setMessage(r.data.message || "Password updated successfully.");
      setTimeout(() => navigate("/login", { replace: true }), 2000);
    } catch (err) {
      setError(err.response?.data?.message || "Cannot connect to server.");
      if (err.response?.status === 401) {
        // reset session expired -> start again from the email step
        setStep(1);
        setResetToken("");
      } else {
        loadCaptcha(); // captcha is single use
      }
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
            <div className="expense-icon"><KeyRound size={44} /></div>
            <h1>Reset your password.</h1>
            <p>Verify your registered email, choose a new password and confirm the CAPTCHA to get back into your account.</p>
          </div>
        </div>

        <div className="auth-right">
          <h2>Forgot password</h2>
          <p className="subtitle">
            {step === 1 ? "Enter your registered email address." : "Choose a new password."}
          </p>

          {step === 1 && (
            <form onSubmit={verifyEmail}>
              <div className="input-group">
                <span><Mail size={17} /></span>
                <input
                  type="email"
                  placeholder="Registered email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {error && <div className="error-message">{error}</div>}
              {message && <div className="success-message">{message}</div>}

              <button className="main-btn" disabled={loading}>
                {loading ? "Checking..." : <>Verify email <ArrowRight size={16} /></>}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={resetPassword}>
              <div className="input-group">
                <span><LockKeyhole size={17} /></span>
                <input
                  type="password"
                  placeholder="New password (min 8, letter + number)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="input-group">
                <span><LockKeyhole size={17} /></span>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <div className="captcha-row">
                <div
                  className="captcha"
                  style={{ letterSpacing: 0 }}
                  dangerouslySetInnerHTML={{ __html: captchaSvg }}
                />
                <button type="button" className="refresh-btn" onClick={loadCaptcha} title="New CAPTCHA">
                  <RefreshCw size={18} />
                </button>
              </div>

              <input
                className="captcha-input"
                placeholder="Enter CAPTCHA"
                value={captcha}
                onChange={(e) => setCaptcha(e.target.value)}
                autoComplete="off"
              />

              {error && <div className="error-message">{error}</div>}
              {message && <div className="success-message">{message}</div>}

              <button className="main-btn" disabled={loading}>
                {loading ? "Updating..." : <>Update password <ArrowRight size={16} /></>}
              </button>
            </form>
          )}

          <p className="bottom-text">
            Remembered your password?
            <span className="link" onClick={() => navigate("/login")}>Back to sign in</span>
          </p>
        </div>
      </div>
    </div>
  );
}