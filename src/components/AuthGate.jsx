import { useEffect } from "react";
import { adminCount, ready } from "../lib/auth.js";
import useAuth from "../hooks/useAuth.js";
import LoginScreen from "./LoginScreen.jsx";
import RecoveryScreen from "./RecoveryScreen.jsx";

export default function AuthGate({ children }) {
  const auth = useAuth();

  useEffect(() => {
    ready();
  }, []);

  useEffect(() => {
    document.body.classList.toggle("auth-locked", auth.ready && !auth.user);
  }, [auth.ready, auth.user]);

  if (!auth.ready) {
    return (
      <div className="page-loading" role="status">
        <div className="auth-spinner" />
        <p className="page-loading-text">Loading accounts and roles…</p>
      </div>
    );
  }

  if (auth.loadState === "error" && !auth.hasUsers) {
    return (
      <div className="auth-overlay" id="authOffline">
        <div className="auth-card auth-card-static">
          <div className="auth-logo">!</div>
          <h2>Connection problem</h2>
          <p className="auth-sub">
            We could not reach the server to load accounts, so the sign-in page
            cannot be shown yet. Check your internet connection and try again.
          </p>
          <button
            className="btn auth-submit"
            type="button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!auth.user) {
    if (auth.hasUsers && adminCount() === 0) return <RecoveryScreen />;
    return (
      <LoginScreen
        first={!auth.hasUsers}
        offline={auth.loadState === "error"}
      />
    );
  }

  return children;
}
