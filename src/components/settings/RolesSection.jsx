import { Fragment, useState } from "react";
import {
  ALL_PERMS,
  adminCount,
  currentUser,
  getState,
  normalizePerms,
  notify,
  saveState,
  uid,
} from "../../lib/auth.js";
import {
  fallbackRoleFor,
  permCount,
  prospectiveAdmins,
  usersWithRole,
} from "../../lib/adminGuards.js";
import { log } from "../../lib/audit.js";
import { confirmDialog } from "../../lib/confirm.js";
import useAuth from "../../hooks/useAuth.js";
import Panel from "../ui/Panel.jsx";
import PermGroups from "./PermGroups.jsx";

export default function RolesSection({ flash }) {
  useAuth();
  const [newName, setNewName] = useState("");
  const [newPerms, setNewPerms] = useState(() => normalizePerms({}));
  const [editor, setEditor] = useState(null);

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

  function addRole() {
    const name = newName.trim();
    if (!name) {
      flash("Enter a name for the new role.");
      return;
    }
    if (state.roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      flash(`A role called "${name}" already exists.`);
      return;
    }
    const role = { id: uid(), name, perms: normalizePerms(newPerms) };
    state.roles.push(role);
    persist();
    log("role.create", { roleId: role.id, name });
    setNewName("");
    setNewPerms(normalizePerms({}));
    flash(`Role "${name}" created.`);
  }

  function openEditor(role) {
    setEditor({ roleId: role.id, name: role.name, perms: { ...role.perms } });
  }

  function saveRole() {
    if (!editor) return;
    const role = state.roles.find((r) => r.id === editor.roleId);
    if (!role) return;
    const name = editor.name.trim() || role.name;
    const clash = state.roles.some(
      (x) => x.id !== role.id && x.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) {
      flash(`A role called "${name}" already exists.`);
      return;
    }

    const newPermsValue = normalizePerms(editor.perms);
    if (
      adminCount() >= 1 &&
      prospectiveAdmins({ editRoleId: role.id, editPerms: newPermsValue }) === 0
    ) {
      flash(
        "This is the only admin role — it must keep every permission. Make another user admin first.",
      );
      return;
    }

    role.name = name;
    role.perms = newPermsValue;
    persist();
    log("role.update", {
      roleId: role.id,
      name,
      permCount: permCount(newPermsValue),
    });
    setEditor(null);
    flash(`Saved role "${name}".`);
  }

  async function deleteRole(role) {
    const fallback = fallbackRoleFor(role);
    if (!fallback) {
      flash("At least one role is required.");
      return;
    }
    if (
      adminCount() >= 1 &&
      prospectiveAdmins({ moveRoleId: role.id, moveToRoleId: fallback.id }) ===
        0
    ) {
      flash(
        "Can't delete this role — it would leave the system with no admin.",
      );
      return;
    }
    if (!(await confirmDialog(`Delete role "${role.name}"?`))) return;

    state.users.forEach((u) => {
      if (u.roleId === role.id) u.roleId = fallback.id;
    });
    state.roles = state.roles.filter((r) => r.id !== role.id);
    persist();
    log("role.delete", { roleId: role.id, name: role.name });
    setEditor(null);
    flash(`Role "${role.name}" deleted.`);
  }

  const me = currentUser();

  return (
    <Panel className="settings-group">
      <h2>Roles</h2>
      <p className="group-note">
        Create named roles and choose exactly which pages and actions they
        allow. Assign a role to a user in the Users section below.
      </p>

      <ul className="group-list role-list">
        {state.roles.length === 0 && (
          <li className="group-empty">
            No roles yet. Add one below so it can be assigned to users.
          </li>
        )}
        {state.roles.map((role) => {
          const isMine = !!me && me.roleId === role.id;
          const fallback = fallbackRoleFor(role);
          const wouldLoseAdmin =
            adminCount() >= 1 &&
            (!fallback ||
              prospectiveAdmins({
                moveRoleId: role.id,
                moveToRoleId: fallback.id,
              }) === 0);
          const deleteTitle =
            state.roles.length <= 1
              ? "At least one role is required"
              : wouldLoseAdmin
                ? "Deleting it would leave the system with no admin"
                : undefined;

          return (
            <Fragment key={role.id}>
              <li className="group-item role-item">
                <span className="group-name" title={role.name}>
                  {role.name}
                </span>
                <span className={"group-meta" + (isMine ? " active-tag" : "")}>
                  {permCount(role.perms)}/{ALL_PERMS.length} permissions ·{" "}
                  {usersWithRole(role.id)} user(s)
                  {isMine ? " · your role" : ""}
                </span>
                <div className="group-actions">
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => openEditor(role)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="mini-btn danger"
                    disabled={wouldLoseAdmin}
                    title={deleteTitle}
                    onClick={() => deleteRole(role)}
                  >
                    Delete
                  </button>
                </div>
              </li>
              {editor && editor.roleId === role.id && (
                <li className="perm-editor">
                  <label className="auth-field perm-editor-field">
                    <span>Role name</span>
                    <input
                      type="text"
                      autoComplete="off"
                      autoFocus
                      value={editor.name}
                      onChange={(e) =>
                        setEditor({ ...editor, name: e.target.value })
                      }
                    />
                  </label>
                  <PermGroups
                    perms={editor.perms}
                    onChange={(perms) => setEditor({ ...editor, perms })}
                  />
                  <div className="perm-editor-actions">
                    <button
                      type="button"
                      className="mini-btn primary"
                      onClick={saveRole}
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

      <div className="user-add">
        <div className="user-add-row">
          <input
            type="text"
            placeholder="New role name"
            autoComplete="off"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addRole();
              }
            }}
          />
          <button type="button" className="btn" onClick={addRole}>
            Add role
          </button>
        </div>
        <details className="perm-details">
          <summary>Permissions</summary>
          <PermGroups perms={newPerms} onChange={setNewPerms} />
        </details>
      </div>
    </Panel>
  );
}
