import { useSyncExternalStore } from "react";

export default function useStore(store) {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store.get();
}
