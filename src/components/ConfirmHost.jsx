import useStore from "../hooks/useStore.js";
import { confirmStore, resolveConfirm } from "../lib/confirm.js";
import Button from "./ui/Button.jsx";
import Modal from "./ui/Modal.jsx";

export default function ConfirmHost() {
  const dialog = useStore(confirmStore);

  if (!dialog) return null;

  const close = (value) => resolveConfirm(value);

  return (
    <Modal
      title={dialog.title}
      role="alertdialog"
      onClose={() => close(false)}
      actions={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            {dialog.cancelLabel}
          </Button>
          <Button autoFocus onClick={() => close(true)}>
            {dialog.confirmLabel}
          </Button>
        </>
      }
    >
      <p>{dialog.message}</p>
    </Modal>
  );
}
