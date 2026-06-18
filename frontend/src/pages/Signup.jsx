import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import PasswordInput from "../components/PasswordInput.jsx";

// Today's date as YYYY-MM-DD, used to stop people picking a future birth date.
const TODAY = new Date().toISOString().slice(0, 10);

export default function Signup() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Phone: keep only digits, max 8 (Lebanon).
  function handlePhone(e) {
    setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 8) });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    // Quick checks before sending (the backend double-checks too).
    if (form.phone.length !== 8) {
      setError("Phone must be exactly 8 digits (e.g. 71123456)");
      return;
    }

    setLoading(true);
    try {
      const data = await api.signup(form);
      loginSuccess(data);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Create account</h1>
        <p className="subtitle">Sign up to get started</p>

        {error && <div className="alert">{error}</div>}

        <label>
          Name
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Jane Doe"
            required
          />
        </label>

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
          Phone number
          <input
            type="tel"
            name="phone"
            value={form.phone}
            onChange={handlePhone}
            inputMode="numeric"
            placeholder="71123456"
            required
          />
          <span className="hint">8 digits, Lebanon (e.g. 71123456)</span>
        </label>

        <label>
          Date of birth
          <input
            type="date"
            name="dateOfBirth"
            value={form.dateOfBirth}
            onChange={handleChange}
            max={TODAY}
            required
          />
        </label>

        <label>
          Gender
          <select name="gender" value={form.gender} onChange={handleChange} required>
            <option value="" disabled>
              Select…
            </option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>

        <label>
          Password
          <PasswordInput
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="At least 6 characters"
            minLength={6}
            required
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Creating…" : "Sign up"}
        </button>

        <p className="switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
