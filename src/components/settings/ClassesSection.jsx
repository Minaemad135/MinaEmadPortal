import { useRef, useState } from "react";
import { log } from "../../lib/audit.js";
import { confirmDialog } from "../../lib/confirm.js";
import { normGroup, save, setState, uid } from "../../lib/classes.js";
import useClasses from "../../hooks/useClasses.js";
import Panel from "../ui/Panel.jsx";
import Skeleton from "../ui/Skeleton.jsx";

function studentLabel(n) {
  return `${n} student${n === 1 ? "" : "s"}`;
}

export default function ClassesSection({ flash }) {
  const classes = useClasses();
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const cancelled = useRef(false);

  const groups = classes.groups;

  function persist(nextGroups, nextActive) {
    const next = { activeGroup: nextActive, groups: nextGroups };
    setState(next);
    return save(next).catch((err) => {
      console.error("[settings] save failed", err);
      flash("Save failed: " + (err && err.message ? err.message : err));
    });
  }

  function startRename(group) {
    cancelled.current = false;
    setRenaming({ id: group.id, value: group.name });
  }

  function cancelRename() {
    cancelled.current = true;
    setRenaming(null);
  }

  function commitRename() {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    if (!renaming) return;
    const group = groups.find((g) => g.id === renaming.id);
    const value = renaming.value.trim();
    setRenaming(null);
    if (!group || !value || value === group.name) return;
    persist(
      groups.map((g) => (g.id === group.id ? { ...g, name: value } : g)),
      classes.activeGroup,
    );
    log("class.rename", { from: group.name, to: value });
    flash(`Renamed to "${value}".`);
  }

  async function deleteGroup(group) {
    const count = group.students.length;
    const message = `Delete "${group.name}"${
      count ? ` and its ${count} student(s) and attendance records` : ""
    }?`;
    if (!(await confirmDialog(message))) return;
    const nextGroups = groups.filter((g) => g.id !== group.id);
    const nextActive =
      classes.activeGroup === group.id
        ? nextGroups.length
          ? nextGroups[0].id
          : ""
        : classes.activeGroup;
    persist(nextGroups, nextActive);
    log("class.delete", { name: group.name, students: count });
    flash(`"${group.name}" deleted.`);
  }

  function addGroup() {
    const name = newName.trim();
    if (!name) return;
    const group = normGroup({
      id: uid(),
      name,
      year: new Date().getFullYear(),
      weekdays: [5],
    });
    setNewName("");
    persist([...groups, group], classes.activeGroup || group.id);
    log("class.create", { name });
    flash(`"${name}" added.`);
  }

  return (
    <Panel className="settings-group">
      <h2>Classes / groups</h2>
      <p className="group-note">
        Add, rename or remove the classes used on the Attendance page. Changes
        save instantly.
      </p>

      {!classes.hydrated ? (
        <Skeleton lines={3} />
      ) : (
        <ul className="group-list">
          {groups.length === 0 && (
            <li className="group-empty">
              No classes yet. Add one below — it will show up on the Attendance
              page.
            </li>
          )}
          {groups.map((group) => {
            const isActive = group.id === classes.activeGroup;
            const isRenaming = renaming && renaming.id === group.id;
            return (
              <li className="group-item" key={group.id}>
                {isRenaming ? (
                  <input
                    type="text"
                    className="group-rename"
                    autoFocus
                    value={renaming.value}
                    onChange={(e) =>
                      setRenaming({ id: group.id, value: e.target.value })
                    }
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRename();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelRename();
                      }
                    }}
                  />
                ) : (
                  <span className="group-name" title={group.name}>
                    {group.name}
                  </span>
                )}
                <span
                  className={"group-meta" + (isActive ? " active-tag" : "")}
                >
                  {studentLabel(group.students.length)}
                  {isActive ? " · active" : ""}
                </span>
                <div className="group-actions">
                  {isRenaming ? (
                    <>
                      <button
                        type="button"
                        className="mini-btn primary"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={commitRename}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={cancelRename}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => startRename(group)}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="mini-btn danger"
                        disabled={groups.length <= 1}
                        title={
                          groups.length <= 1
                            ? "At least one class is required"
                            : undefined
                        }
                        onClick={() => deleteGroup(group)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="group-add">
        <input
          type="text"
          placeholder="New class name"
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addGroup();
            }
          }}
        />
        <button type="button" className="btn" onClick={addGroup}>
          Add class
        </button>
      </div>
    </Panel>
  );
}
