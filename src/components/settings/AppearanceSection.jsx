import { useEffect, useState } from "react";
import { log } from "../../lib/audit.js";
import {
  designs,
  get,
  save,
  subscribe,
  themes,
} from "../../lib/theme.js";

const THEME_LABELS = {
  auto: "Auto",
  midnight: "Midnight",
  daylight: "Daylight",
  ocean: "Ocean",
  sunset: "Sunset",
  forest: "Forest",
  amoled: "AMOLED",
  nord: "Nord",
};

const DESIGN_LABELS = {
  classic: "Classic",
  minimal: "Minimal",
  rounded: "Rounded",
  sharp: "Sharp",
  glass: "Glass",
};

export default function AppearanceSection({ flash }) {
  const [settings, setSettings] = useState(get);

  useEffect(() => subscribe(() => setSettings(get())), []);

  function chooseTheme(value) {
    save({ theme: value });
    log("settings.themeChange", { theme: value });
    flash(`Theme set to ${THEME_LABELS[value]}.`);
  }

  function chooseDesign(value) {
    save({ design: value });
    log("settings.designChange", { design: value });
    flash(`Design set to ${DESIGN_LABELS[value]}.`);
  }

  return (
    <>
      <div className="settings-group">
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
              <span className="swatch" data-theme-preview={value}>
                <span className="swatch-bar" />
                <span className="swatch-dot" />
              </span>
              <span className="option-label">{THEME_LABELS[value]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="settings-group">
        <h2>Design</h2>
        <div className="option-grid">
          {designs.map((value) => (
            <button
              key={value}
              type="button"
              className="option"
              aria-pressed={settings.design === value}
              onClick={() => chooseDesign(value)}
            >
              <span className="shape" data-design-preview={value} />
              <span className="option-label">{DESIGN_LABELS[value]}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
