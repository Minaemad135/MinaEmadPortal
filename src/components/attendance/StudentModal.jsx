import { useEffect, useRef, useState } from "react";

export default function StudentModal({ student, onSave, onClose }) {
  const [name, setName] = useState(student.name);
  const [notes, setNotes] = useState(student.notes || "");
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
    nameRef.current?.select();
  }, []);

  function submit() {
    onSave({ name: name.trim() || student.name, notes });
  }

  return (
    <div
      className="modal"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        else if (e.key === "Enter" && e.target.tagName === "INPUT") {
          e.preventDefault();
          submit();
        }
      }}
    >
      <div className="modal-backdrop" onClick={onClose} />
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalTitle"
      >
        <h2 id="modalTitle">Edit student</h2>
        <div className="modal-body">
          <label className="modal-field">
            <span>Name</span>
            <input
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="modal-field">
            <span>Code (auto-generated)</span>
            <input type="text" value={student.code} readOnly />
          </label>
          <label className="modal-field">
            <span>Notes</span>
            <textarea
              rows={3}
              placeholder="optional"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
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
