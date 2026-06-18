import { useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";

export default function Dashboard() {
  const { user, token, logout, logoutEverywhere, refreshUser } = useAuth();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleResend() {
    setBusy(true);
    setNotice("");
    try {
      const data = await api.resendVerification(token);
      setNotice(data.message);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h1>Hello, {user?.name} 👋</h1>
        <p className="subtitle">You are logged in.</p>

        {/* Email verification status */}
        {user?.is_verified ? (
          <div className="badge verified">✅ Email verified</div>
        ) : (
          <div className="badge unverified">
            ⚠️ Your email isn&apos;t verified yet.
            <div className="badge-actions">
              <button onClick={handleResend} disabled={busy}>
                {busy ? "Sending…" : "Resend verification email"}
              </button>
              <button className="ghost" onClick={refreshUser}>
                I&apos;ve verified — refresh
              </button>
            </div>
          </div>
        )}

        {notice && <div className="alert info">{notice}</div>}

        <div className="info">
          <div>
            <strong>Email</strong>
            <span>{user?.email}</span>
          </div>
          <div>
            <strong>Phone</strong>
            <span>{user?.phone || "—"}</span>
          </div>
          <div>
            <strong>Date of birth</strong>
            <span>{user?.date_of_birth || "—"}</span>
          </div>
          <div>
            <strong>Age</strong>
            <span>{user?.age != null ? `${user.age} years` : "—"}</span>
          </div>
          <div>
            <strong>Gender</strong>
            <span style={{ textTransform: "capitalize" }}>{user?.gender || "—"}</span>
          </div>
          <div>
            <strong>User ID</strong>
            <span>{user?.id}</span>
          </div>
        </div>

        <button onClick={logout}>Log out</button>
        <button className="ghost" onClick={logoutEverywhere}>
          Log out of all devices
        </button>
      </div>
    </div>
  );
}
