import { useState } from "react";

// A password <input> with a "show/hide" toggle button.
// Accepts the same props you'd pass to a normal input (name, value, onChange…).
export default function PasswordInput(props) {
  const [show, setShow] = useState(false);

  return (
    <div className="password-field">
      <input {...props} type={show ? "text" : "password"} />
      <button
        type="button"
        className="toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}
