import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import PasswordInput from "../components/PasswordInput.jsx";

export default function Login() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [step, setStep] = useState("credentials"); // "credentials" | "code"
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Step 1: submit email + password. Backend emails a 6-digit code.
  async function handleCredentials(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.login(form);
      if (data.mfaRequired) {
        setStep("code");
      } else {
        // (Fallback in case 2FA is ever turned off server-side.)
        loginSuccess(data);
        navigate("/");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Step 2: submit the code to finish logging in.
  async function handleCode(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.verifyLoginCode(form.email, code);
      loginSuccess(data);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (step === "code") {
    return (
      <div className="auth-wrapper">
        <form className="auth-card" onSubmit={handleCode}>
          <h1>Enter your code</h1>
          <p className="subtitle">
            We sent a 6-digit code to {form.email}
          </p>

          {error && <div className="alert">{error}</div>}

          <label>
            Verification code
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              autoFocus
              required
            />
          </label>

          <button type="submit" disabled={loading}>
            {loading ? "Verifying…" : "Verify & log in"}
          </button>

          <p className="switch">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setStep("credentials");
                setCode("");
                setError("");
              }}
            >
              Back
            </button>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-wrapper">
      <form className="auth-card" onSubmit={handleCredentials}>
        <h1>Welcome back</h1>
        <p className="subtitle">Log in to your account</p>

        {error && <div className="alert">{error}</div>}

        <label>
          Email
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            required
          />
        </label>

        <label>
          Password
          <PasswordInput
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Your password"
            required
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Sending code…" : "Log in"}
        </button>

        <div className="auth-links">
          <Link className="link" to="/forgot">
            Forgot password?
          </Link>
          <span>
            No account? <Link to="/signup">Create one</Link>
          </span>
        </div>
      </form>
    </div>
  );
}
