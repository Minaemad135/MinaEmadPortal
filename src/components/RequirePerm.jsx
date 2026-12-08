import { Link } from "react-router-dom";
import { can, currentUser } from "../lib/auth.js";
import useAuth from "../hooks/useAuth.js";

function AccessDenied() {
  const auth = useAuth();
  return (
    <div className="auth-denied-box">
      <div className="auth-card auth-card-static">
        <div className="auth-logo">!</div>
        <h2>No access</h2>
        <p className="auth-sub">
          You are signed in as {auth.user ? auth.user.name : "unknown"}, and
          this account does not have permission to open this page.
        </p>
        <Link
          to="/"
          className="btn auth-submit"
          style={{ textAlign: "center" }}
        >
          Go to home page
        </Link>
      </div>
    </div>
  );
}

export default function RequirePerm({ perm, children }) {
  useAuth();
  if (!currentUser() || !can(perm)) return <AccessDenied />;
  return children;
}
