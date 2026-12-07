import { useEffect, useRef, useState } from "react";
import {
  getState,
  hashPassword,
  notify,
  roleById,
  saveState,
  uid,
  validateUsername,
} from "../../lib/auth.js";
import { validatePhoneNumber } from "../../lib/adminGuards.js";
import { log } from "../../lib/audit.js";
import useFocusTrap from "../../hooks/useFocusTrap.js";

export default function UserModal({ flash, onClose }) {
  const state = getState();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(state.roles[0]?.id || "");
  const [error, setError] = useState("");
  const firstRef = useRef(null);
  const cardRef = useRef(null);
  useFocusTrap(cardRef);

  useEffect(() => {
    const timer = setTimeout(() => firstRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  function submit() {
    setError("");
    const first = firstName.trim();
    const last = lastName.trim();
    const name = username.trim();
    const phoneValue = phone.trim();

    if (!first) return setError("Enter a first name.");
    if (!last) return setError("Enter a last name.");

    const nameErr = validateUsername(name);
    if (nameErr) return setError(nameErr);

    const phoneErr = validatePhoneNumber(phoneValue);
    if (phoneErr) return setError(phoneErr);

    if (state.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
      return setError(`A user named "${name}" already exists.`);
    }
    if (password.length < 4) {
      return setError("Password must be at least 4 characters.");
    }
    if (!roleById(roleId)) {
      return setError("Pick a role for the new user.");
    }

    const newUser = {
      id: uid(),
      firstName: first,
      lastName: last,
      name,
      phone: phoneValue,
      passwordHash: hashPassword(password),
      roleId,
    };
    state.users.push(newUser);

    const pending = saveState();
    notify();
    if (pending && typeof pending.catch === "function") {
      pending.catch((err) => {
        console.error("[settings] save failed", err);
        flash("Save failed: " + (err && err.message ? err.message : err));
      });
    }

    log("user.create", {
      userId: newUser.id,
      username: name,
      role: (roleById(roleId) || {}).name || roleId,
    });

    const display = [first, last].filter(Boolean).join(" ") || name;
    flash(`"${display}" can now sign in.`);
    onClose();
    return undefined;
  }

  return (
    <div
      className="modal"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-card" role="dialog" aria-modal="true" ref={cardRef}>
        <h2>Add user</h2>
        <div className="modal-body">
          <label className="modal-field">
            <span>First name</span>
            <input
              ref={firstRef}
              type="text"
              autoComplete="off"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </label>
          <label className="modal-field">
            <span>Last name</span>
            <input
              type="text"
              autoComplete="off"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </label>
          <label className="modal-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="off"
              maxLength={11}
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.replace(/\s/g, "").slice(0, 11))
              }
            />
          </label>
          <label className="modal-field">
            <span>Phone number (optional)</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={11}
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/[^0-9]/g, "").slice(0, 11))
              }
            />
          </label>
          <label className="modal-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="modal-field">
            <span>Role</span>
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {state.roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <p className="auth-error">{error}</p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={submit}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
