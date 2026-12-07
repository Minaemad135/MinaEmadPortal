import { useEffect, useRef, useState } from "react";
import { recoverAdmin } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import useAuth from "../hooks/useAuth.js";

export default function RecoveryScreen() {
  const auth = useAuth();
  const [userId, setUserId] = useState(auth.users[0]?.id || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const passInput = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => passInput.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await recoverAdmin(userId, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      setPassword("");
      passInput.current?.focus();
      log("auth.recoveryFailed", {
        username: auth.users.find((u) => u.id === userId)?.name,
        msg: res.error,
      });
      return;
    }
    log("auth.adminRecovery", {
      username: res.user.name,
      userId: res.user.id,
    });
  }

  return (
    <div className="auth-overlay" id="authRecovery">
      <form className="auth-card" id="recoveryForm" onSubmit={onSubmit}>
        <div className="auth-logo">!</div>
        <h2>No admin account</h2>
        <p className="auth-sub">
          Every account has been demoted, so nobody can manage users any more.
          Pick an account, enter its password, and it will be given full admin
          access.
        </p>

        <label className="auth-field">
          <span>Account</span>
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            {auth.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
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

        <button className="btn auth-submit" type="submit" disabled={busy}>
          Restore admin access
        </button>
      </form>
    </div>
  );
}
