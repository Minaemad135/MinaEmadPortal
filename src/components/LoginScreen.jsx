import { useEffect, useRef, useState } from "react";
import { createFirstAdmin, login } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import useAuth from "../hooks/useAuth.js";

export default function LoginScreen({ first, offline }) {
  const auth = useAuth();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nameInput = useRef(null);
  const passInput = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => nameInput.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  function fail(msg) {
    setError(msg);
    setPassword("");
    setConfirm("");
    passInput.current?.focus();
    log("auth.loginFailed", { msg, username: name.trim() });
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const res = first
      ? await createFirstAdmin(name, password, confirm)
      : await login(name, password);
    setBusy(false);
    if (!res.ok) {
      fail(res.error);
      return;
    }
    log(first ? "auth.firstAdminCreated" : "auth.login", {
      username: res.user.name,
      userId: res.user.id,
    });
  }

  return (
    <div className="auth-overlay" id="authOverlay">
      <form className="auth-card" id="authForm" onSubmit={onSubmit}>
        <div className="auth-logo">M</div>
        <h2>{first ? "Create the first admin" : "Sign in"}</h2>
        <p className="auth-sub">
          {first
            ? "This account gets every permission."
            : offline
              ? "Could not reach the server — signing in with saved accounts."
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
            autoComplete={first ? "new-password" : "current-password"}
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {first && (
          <label className="auth-field">
            <span>Confirm password</span>
            <input
              type="password"
              autoComplete="new-password"
              placeholder="••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </label>
        )}

        <p className="auth-error">{error}</p>

        <button className="btn auth-submit" type="submit" disabled={busy}>
          {first ? "Create admin" : "Sign in"}
        </button>

        {!first && auth.users.length > 0 && (
          <div className="auth-accounts">
            <span>Accounts:</span>
            {auth.users.map((u) => (
              <button
                key={u.id}
                type="button"
                className="auth-account"
                onClick={() => {
                  setName(u.name);
                  passInput.current?.focus();
                }}
              >
                {u.name}
              </button>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
