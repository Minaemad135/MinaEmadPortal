import { log } from "../../lib/audit.js";
import { save, themes, themeStore } from "../../lib/theme.js";
import useStore from "../../hooks/useStore.js";
import Panel from "../ui/Panel.jsx";

const THEME_LABELS = {
  auto: "Auto",
  light: "Light",
  dark: "Dark",
};

export default function AppearanceSection({ flash }) {
  const settings = useStore(themeStore);

  function chooseTheme(value) {
    save({ theme: value });
    log("settings.themeChange", { theme: value });
    flash(`Theme set to ${THEME_LABELS[value]}.`);
  }

  return (
    <Panel className="settings-group">
      <h2>Theme</h2>
      <p className="group-note">Choose a theme or let it follow your system.</p>
      <div className="option-grid">
        {themes.map((value) => (
          <button
            key={value}
            type="button"
            className="option"
            aria-pressed={settings.theme === value}
            onClick={() => chooseTheme(value)}
          >
            <span className="option-label">{THEME_LABELS[value]}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
