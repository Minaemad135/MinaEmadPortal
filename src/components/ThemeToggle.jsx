import useStore from "../hooks/useStore.js";
import {
  DARK_THEME,
  LIGHT_THEME,
  get,
  isDark,
  save,
  themeStore,
} from "../lib/theme.js";
import { log } from "../lib/audit.js";

export default function ThemeToggle() {
  const settings = useStore(themeStore);
  const dark = isDark();

  function toggle() {
    if (settings.theme === "auto") save({ theme: DARK_THEME });
    else if (dark) save({ theme: LIGHT_THEME });
    else save({ theme: DARK_THEME });
    log("settings.themeToggle", { theme: get().theme });
  }

  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={
        settings.theme === "auto"
          ? "Auto theme (toggle to manual)"
          : dark
            ? "Switch to light mode"
            : "Switch to dark mode"
      }
      title={
        settings.theme === "auto"
          ? "Auto (system)"
          : dark
            ? "Light mode"
            : "Dark mode"
      }
    >
      {dark ? "\u2600" : "\u263E"}
    </button>
  );
}
