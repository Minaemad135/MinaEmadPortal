import { createStore } from "./createStore.js";

export const confirmStore = createStore(null);

let resolver = null;

export function confirmDialog(message, options = {}) {
  const {
    title = "Please confirm",
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    danger = true,
  } = options;
  if (resolver) resolver(false);
  return new Promise((resolve) => {
    resolver = resolve;
    confirmStore.set({
      message,
      title,
      confirmLabel,
      cancelLabel,
      danger,
    });
  });
}

export function resolveConfirm(value) {
  confirmStore.set(null);
  const resolve = resolver;
  resolver = null;
  if (resolve) resolve(value);
}
