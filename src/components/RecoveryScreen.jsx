import { useState } from "react";
import { logout, recoverAdmin } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import Button from "./ui/Button.jsx";

export default function RecoveryScreen({ user }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const adminExists = error.includes("admin already exists");

  async function restore() {
    setBusy(true);
    setError("");
    const res = await recoverAdmin();
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      log("auth.recoveryFailed", { msg: res.error });
      return;
    }
    log("auth.adminRecovery", {
      username: res.user ? res.user.name : null,
      userId: res.user ? res.user.id : null,
    });
  }

  return (
    <div className="auth-overlay" id="authRecovery">
      <div className="auth-card auth-card-static">
        <div className="auth-logo">!</div>
        <h2>{adminExists ? "Admin already exists" : "No role assigned"}</h2>
        <p className="auth-sub">
          Signed in as <strong>{user ? user.name : "unknown"}</strong>.{" "}
          {adminExists
            ? "Another account already has admin access. Sign out and sign in with that account instead."
            : "Your account has no role yet. If you are setting this up (or the admin account was lost), you can claim full admin access below."}
        </p>
        <p className="auth-error">{error}</p>
        {!adminExists && (
          <Button className="auth-submit" onClick={restore} disabled={busy}>
            Restore admin access
          </Button>
        )}
        <Button variant="ghost" onClick={() => logout()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
