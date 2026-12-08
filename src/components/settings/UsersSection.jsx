import { Fragment, useState } from "react";
import {
  ALL_PERMS,
  deleteUserAccount,
  getState,
  notify,
  roleOf,
  saveState,
  updateUserAccount,
  updateUserPassword,
  validateUsername,
} from "../../lib/auth.js";
import {
  displayNameOf,
  permCount,
  soleAdminGuard,
  validatePhoneNumber,
} from "../../lib/adminGuards.js";
import { log } from "../../lib/audit.js";
import { confirmDialog } from "../../lib/confirm.js";
import useAuth from "../../hooks/useAuth.js";
import Panel from "../ui/Panel.jsx";
import UserModal from "./UserModal.jsx";

export default function UsersSection({ flash }) {
  useAuth();
  const [editor, setEditor] = useState(null);
  const [adding, setAdding] = useState(false);

  const state = getState();

  function persist() {
    const pending = saveState();
    notify();
    if (pending && typeof pending.catch === "function") {
      pending.catch((err) => {
        console.error("[settings] save failed", err);
        flash("Save failed: " + (err && err.message ? err.message : err));
      });
    }
    return pending;
  }

  function openEditor(user) {
    setEditor({
      userId: user.id,
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      name: user.name,
      phone: user.phone || "",
      password: "",
      roleId: user.roleId,
    });
  }

  async function saveUser() {
    const user = state.users.find((u) => u.id === editor.userId);
    if (!user) return;
    const rawName = editor.name.trim();
    const nameErr = validateUsername(rawName);
    if (nameErr) {
      flash(nameErr);
      return;
    }
    const clash = state.users.some(
      (x) => x.id !== user.id && x.name.toLowerCase() === rawName.toLowerCase(),
    );
    if (clash) {
      flash(`Another user is already called "${rawName}".`);
      return;
    }
    if (editor.password && editor.password.length < 4) {
      flash("Password must be at least 4 characters.");
      return;
    }
    if (soleAdminGuard(user) && editor.roleId !== user.roleId) {
      flash(
        "This is the only admin — its role can't be changed. Make another user admin first.",
      );
      return;
    }
    const phoneErr = validatePhoneNumber(editor.phone.trim());
    if (phoneErr) {
      flash(phoneErr);
      return;
    }

    const oldRole = user.roleId;
    const nameChanged = rawName !== user.name;
    const passwordChanged = !!editor.password;

    if (nameChanged) {
      const res = await updateUserAccount({
        userId: user.id,
        username: rawName,
        firstName: editor.firstName.trim(),
        lastName: editor.lastName.trim(),
        phone: editor.phone.trim(),
      });
      if (!res.ok) {
        flash(res.error);
        return;
      }
    }

    if (passwordChanged) {
      const res = await updateUserPassword(user.id, editor.password);
      if (!res.ok) {
        flash(res.error);
        return;
      }
    }

    const fresh = getState().users.find((u) => u.id === editor.userId);
    if (!fresh) return;
    fresh.roleId = editor.roleId;
    if (!nameChanged) {
      fresh.firstName = editor.firstName.trim();
      fresh.lastName = editor.lastName.trim();
      fresh.phone = editor.phone.trim();
    }

    persist();
    log("user.update", {
      userId: fresh.id,
      username: fresh.name,
      roleChanged: oldRole !== fresh.roleId,
      passwordChanged,
    });
    setEditor(null);
    flash(`Saved "${displayNameOf(fresh)}".`);
  }

  async function deleteUser(user) {
    if (soleAdminGuard(user)) {
      flash("This is the only admin account — it can't be deleted.");
      return;
    }
    if (!(await confirmDialog(`Delete user "${user.name}"?`))) return;
    const res = await deleteUserAccount(user.id);
    if (!res.ok) {
      flash(res.error);
      return;
    }
    log("user.delete", { userId: user.id, username: user.name });
    flash(`"${user.name}" deleted.`);
  }

  const meId = state.currentUserId;

  return (
    <Panel className="settings-group">
      <h2>Users</h2>
      <p className="group-note">
        Add people with their details, then assign one of the roles you created
        above.
      </p>

      <ul className="user-list">
        {state.users.length === 0 && (
          <li className="group-empty">
            No users yet. Add one below — it will be able to sign in right away.
          </li>
        )}
        {state.users.map((user) => {
          const role = roleOf(user);
          const isMe = user.id === meId;
          const displayName = [user.firstName, user.lastName]
            .filter(Boolean)
            .join(" ");
          return (
            <Fragment key={user.id}>
              <li className="group-item user-item">
                <span className="group-name" title={displayName || user.name}>
                  {displayName ? `${displayName} (${user.name})` : user.name}
                </span>
                <span className={"group-meta" + (isMe ? " active-tag" : "")}>
                  {role ? role.name : "no role"} ·{" "}
                  {role ? permCount(role.perms) : 0}/{ALL_PERMS.length}{" "}
                  permissions
                  {isMe ? " · you" : ""}
                </span>
                <div className="group-actions">
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => openEditor(user)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="mini-btn danger"
                    disabled={soleAdminGuard(user) || isMe}
                    title={
                      isMe
                        ? "You can't delete your own account"
                        : soleAdminGuard(user)
                          ? "This is the only admin — it can't be deleted"
                          : undefined
                    }
                    onClick={() => deleteUser(user)}
                  >
                    Delete
                  </button>
                </div>
              </li>
              {editor && editor.userId === user.id && (
                <li className="perm-editor">
                  <div className="perm-editor-row">
                    <label className="auth-field perm-editor-field">
                      <span>First name</span>
                      <input
                        type="text"
                        autoComplete="off"
                        value={editor.firstName}
                        onChange={(e) =>
                          setEditor({ ...editor, firstName: e.target.value })
                        }
                      />
                    </label>
                    <label className="auth-field perm-editor-field">
                      <span>Last name</span>
                      <input
                        type="text"
                        autoComplete="off"
                        value={editor.lastName}
                        onChange={(e) =>
                          setEditor({ ...editor, lastName: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <div className="perm-editor-row">
                    <label className="auth-field perm-editor-field">
                      <span>Username</span>
                      <input
                        type="text"
                        autoComplete="off"
                        maxLength={11}
                        value={editor.name}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            name: e.target.value
                              .replace(/\s/g, "")
                              .slice(0, 11),
                          })
                        }
                      />
                    </label>
                    <label className="auth-field perm-editor-field">
                      <span>Phone number</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={11}
                        value={editor.phone}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            phone: e.target.value
                              .replace(/[^0-9]/g, "")
                              .slice(0, 11),
                          })
                        }
                      />
                    </label>
                  </div>
                  <div className="perm-editor-row">
                    <label className="auth-field perm-editor-field">
                      <span>New password</span>
                      <input
                        type="password"
                        placeholder="Leave blank to keep"
                        autoComplete="new-password"
                        value={editor.password}
                        onChange={(e) =>
                          setEditor({ ...editor, password: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label className="auth-field perm-editor-field">
                    <span>Role</span>
                    <select
                      value={editor.roleId}
                      onChange={(e) =>
                        setEditor({ ...editor, roleId: e.target.value })
                      }
                    >
                      {state.roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="perm-editor-actions">
                    <button
                      type="button"
                      className="mini-btn primary"
                      onClick={saveUser}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => setEditor(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>

      <div className="group-add">
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          Add user
        </button>
      </div>

      {adding && <UserModal flash={flash} onClose={() => setAdding(false)} />}
    </Panel>
  );
}
