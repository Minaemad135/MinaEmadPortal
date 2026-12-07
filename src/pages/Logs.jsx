import { useCallback, useEffect, useRef, useState } from "react";
import {
  exportJson,
  listRemote,
  testConnection,
} from "../lib/audit.js";
import { config } from "../lib/supabase.js";
import "../styles/logs.css";
import "../../legacy/attendance.css";

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleString();
  } catch (e) {
    return ts;
  }
}

function formatDetail(detail) {
  if (detail == null) return "";
  if (typeof detail === "string") return detail;
  try {
    return JSON.stringify(detail);
  } catch (e) {
    return String(detail);
  }
}

export default function Logs() {
  const [entries, setEntries] = useState([]);
  const [userFilter, setUserFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [diag, setDiag] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const statusTimer = useRef(null);

  useEffect(() => () => clearTimeout(statusTimer.current), []);

  function flash(message) {
    setStatus(message);
    clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(""), 2500);
  }

  const load = useCallback(() => {
    if (!config.enabled) {
      setEntries([]);
      setDiag({
        text: "Supabase is disabled in the config — logs are unavailable.",
        error: true,
      });
      return Promise.resolve();
    }
    return listRemote(500).then((remote) => {
      setEntries(remote);
      setDiag(
        remote.length
          ? null
          : {
              text: 'Supabase returned 0 logs — either the table is empty or the SELECT RLS policy is missing. Click "Test Supabase".',
              error: true,
            },
      );
    });
  }, []);

  useEffect(() => {
    let alive = true;
    load().then(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [load]);

  const users = [...new Set(entries.map((e) => e.userName).filter(Boolean))].sort();
  const actions = [...new Set(entries.map((e) => e.action).filter(Boolean))].sort();

  const activeUser = users.includes(userFilter) ? userFilter : "";
  const activeAction = actions.includes(actionFilter) ? actionFilter : "";

  const filtered = entries
    .filter((e) => !activeUser || e.userName === activeUser)
    .filter((e) => !activeAction || e.action === activeAction);

  function onTest() {
    setTesting(true);
    setDiag({ text: "Testing…", error: false });
    testConnection().then((result) => {
      setTesting(false);
      setDiag({
        text: (result.ok ? "✔ " : "✘ [" + result.step + "] ") + result.message,
        error: !result.ok,
      });
      if (result.ok) load();
    });
  }

  function onRefresh() {
    flash("Refreshing…");
    load().then(() => flash("Loaded from Supabase."));
  }

  function onExport() {
    exportJson(entries);
    flash("Logs exported.");
  }

  return (
    <section className="settings">
      <h1>Activity logs</h1>
      <p className="group-note">
        Every action by every user, on every device — newest first. All logs are
        loaded live from the Supabase database, where they are kept forever.
      </p>

      <div className="log-toolbar">
        <select
          aria-label="Filter by user"
          value={activeUser}
          onChange={(e) => setUserFilter(e.target.value)}
        >
          <option value="">All users</option>
          {users.map((user) => (
            <option key={user} value={user}>
              {user}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by action"
          value={activeAction}
          onChange={(e) => setActionFilter(e.target.value)}
        >
          <option value="">All actions</option>
          {actions.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>

        <button type="button" className="btn ghost" onClick={onRefresh}>
          Refresh
        </button>
        <button type="button" className="btn ghost" onClick={onExport}>
          Export JSON
        </button>
        <button
          type="button"
          className="btn"
          onClick={onTest}
          disabled={testing}
        >
          Test Supabase
        </button>
      </div>

      <p className="log-source">
        {loading
          ? "Loading…"
          : `Source: Supabase database (${entries.length} logs — all devices)`}
      </p>

      {diag && (
        <p
          className={
            "log-diag " + (diag.error ? "log-diag--error" : "log-diag--ok")
          }
        >
          {diag.text}
        </p>
      )}

      <div className="log-table-wrap">
        <table className="log-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Role</th>
              <th>Action</th>
              <th>Details</th>
              <th>Page</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry, index) => (
              <tr key={entry.id || index}>
                <td className="log-time" title={entry.ts}>
                  {formatTime(entry.ts)}
                </td>
                <td>{entry.userName || "anonymous"}</td>
                <td>{entry.role || "—"}</td>
                <td className="log-action">{entry.action}</td>
                <td className="log-detail">{formatDetail(entry.detail)}</td>
                <td>{entry.page || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="group-empty" hidden={filtered.length > 0}>
        No activity recorded yet.
      </p>

      <p className="status" role="status">
        {status}
      </p>
    </section>
  );
}
