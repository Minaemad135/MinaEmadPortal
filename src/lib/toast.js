import { createStore } from "./createStore.js";

let seq = 0;

export const toastStore = createStore([]);

export function dismissToast(id) {
  toastStore.set(toastStore.get().filter((item) => item.id !== id));
}

export function toast(message, tone = "info") {
  const id = ++seq;
  toastStore.set([...toastStore.get(), { id, message, tone }]);
  setTimeout(() => dismissToast(id), 3200);
  return id;
}
