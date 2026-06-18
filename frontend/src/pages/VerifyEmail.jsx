import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

// Reached via the verification link (/verify/:token). Calls the backend to
// confirm the email and shows the result.
export default function VerifyEmail() {
  const { token } = useParams();
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api
      .verify(token)
      .then((data) => {
        if (!active) return;
        setStatus("success");
        setMessage(data.message);
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        {status === "loading" && <h1>Verifying…</h1>}

        {status === "success" && (
          <>
            <h1>✅ Email verified</h1>
            <p className="subtitle">{message}</p>
          </>
        )}

        {status === "error" && (
          <>
            <h1>⚠️ Verification failed</h1>
            <div className="alert">{message}</div>
          </>
        )}

        <Link className="switch" to="/">
          Go to your account
        </Link>
      </div>
    </div>
  );
}
