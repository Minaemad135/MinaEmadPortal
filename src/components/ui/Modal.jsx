import { useId, useRef } from "react";
import useFocusTrap from "../../hooks/useFocusTrap.js";

export default function Modal({
  title,
  onClose,
  children,
  actions,
  role = "dialog",
  className = "",
  onKeyDown,
}) {
  const titleId = useId();
  const cardRef = useRef(null);
  useFocusTrap(cardRef);

  return (
    <div
      className="modal"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose();
          return;
        }
        if (onKeyDown) onKeyDown(event);
      }}
    >
      <div className="modal-backdrop" onClick={onClose} />
      <div
        ref={cardRef}
        className={"modal-card" + (className ? " " + className : "")}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>{title}</h2>
        <div className="modal-body">{children}</div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}
