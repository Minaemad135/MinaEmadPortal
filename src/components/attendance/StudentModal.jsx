import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button.jsx";
import Field from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";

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
    <Modal
      title="Edit student"
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Save</Button>
        </>
      }
    >
      <Field label="Name">
        <input
          ref={nameRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
      </Field>
      <Field label="Code (auto-generated)">
        <input type="text" value={student.code} readOnly />
      </Field>
      <Field label="Notes">
        <textarea
          rows={3}
          placeholder="optional"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
    </Modal>
  );
}
