export function createStore(initial) {
  let state = initial;
  let version = 0;
  const listeners = new Set();

  const emit = () => {
    version += 1;
    listeners.forEach((fn) => fn());
  };

  const set = (next) => {
    state = next;
    emit();
  };

  return {
    get: () => state,
    getVersion: () => version,
    set,
    update: (fn) => set(fn(state)),
    emit,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
