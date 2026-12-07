import useStore from "../hooks/useStore.js";
import { dismissToast, toastStore } from "../lib/toast.js";

export default function Toaster() {
  const items = useStore(toastStore);

  return (
    <div className="toaster" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`toast toast--${item.tone}`}>
          <span>{item.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismissToast(item.id)}
          >
            {"\u00d7"}
          </button>
        </div>
      ))}
    </div>
  );
}
