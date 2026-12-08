import { useEffect, useRef, useState } from "react";
import { login } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import Button from "./ui/Button.jsx";

export default function LoginScreen({ offline }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nameInput = useRef(null);
  const passInput = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => nameInput.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  function fail(msg) {
    setError(msg);
    setPassword("");
    passInput.current?.focus();
    log("auth.loginFailed", { msg, username: name.trim() });
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await login(name, password);
    setBusy(false);
    if (!res.ok) {
      fail(res.error);
      return;
    }
    log("auth.login", {
      username: res.user ? res.user.name : name.trim(),
      userId: res.user ? res.user.id : null,
    });
  }

  return (
    <div className="auth-overlay" id="authOverlay">
      <form className="auth-card" id="authForm" onSubmit={onSubmit}>
        <div className="auth-logo">M</div>
        <h2>Sign in</h2>
        <p className="auth-sub">
          {offline
            ? "Could not reach the server — you can sign in once it is back."
            : ""}
        </p>

        <label className="auth-field">
          <span>Username</span>
          <input
            ref={nameInput}
            type="text"
            autoComplete="username"
            placeholder="e.g. mina_emad"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>

        <label className="auth-field">
          <span>Password</span>
          <input
            ref={passInput}
            type="password"
            autoComplete="current-password"
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        <p className="auth-error">{error}</p>

        <Button type="submit" className="auth-submit" disabled={busy}>
          Sign in
        </Button>
      </form>
    </div>
  );
}
