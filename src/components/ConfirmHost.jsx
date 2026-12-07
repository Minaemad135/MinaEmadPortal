import { useEffect, useRef } from "react";
import useStore from "../hooks/useStore.js";
import { confirmStore, resolveConfirm } from "../lib/confirm.js";

export default function ConfirmHost() {
  const dialog = useStore(confirmStore);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!dialog) return;
    const node = rootRef.current?.querySelector(".btn:last-child");
    if (node) node.focus();
  }, [dialog]);

  if (!dialog) return null;

  return (
    <div
      ref={rootRef}
      className="modal"
      onKeyDown={(e) => {
        if (e.key === "Escape") resolveConfirm(false);
      }}
    >
      <div className="modal-backdrop" onClick={() => resolveConfirm(false)} />
      <div
        className="modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmTitle"
        aria-describedby="confirmMessage"
      >
        <h2 id="confirmTitle">{dialog.title}</h2>
        <div className="modal-body">
          <p id="confirmMessage">{dialog.message}</p>
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => resolveConfirm(false)}
          >
            {dialog.cancelLabel}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => resolveConfirm(true)}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
