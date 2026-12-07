import { createStore } from "./createStore.js";

const KEY = "mina.settings";

const DEFAULTS = {
  theme: "auto",
  design: "classic",
};

const THEMES = [
  "auto",
  "midnight",
  "daylight",
  "ocean",
  "sunset",
  "forest",
  "amoled",
  "nord",
];
const DESIGNS = ["classic", "minimal", "rounded", "sharp", "glass"];
const DARK_THEMES = [
  "midnight",
  "ocean",
  "sunset",
  "forest",
  "amoled",
  "nord",
];
const LIGHT_THEME = "daylight";
const DARK_THEME = "midnight";

function getSystemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return DARK_THEME;
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? LIGHT_THEME
    : DARK_THEME;
}

function resolveTheme(theme) {
  if (theme === "auto") {
    return getSystemTheme();
  }
  return THEMES.includes(theme) && theme !== "auto"
    ? theme
    : DEFAULTS.theme === "auto"
      ? getSystemTheme()
      : DEFAULTS.theme;
}

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}

function normalize(raw) {
  const s = { ...DEFAULTS, ...raw };
  const theme = THEMES.includes(s.theme) ? s.theme : DEFAULTS.theme;
  const design = DESIGNS.includes(s.design) ? s.design : DEFAULTS.design;
  return { theme, design };
}

export const themeStore = createStore(normalize(read()));

function apply() {
  const settings = themeStore.get();
  const root = document.documentElement;
  const resolved = resolveTheme(settings.theme);
  root.dataset.theme = resolved;
  root.dataset.themePref = settings.theme;
  root.dataset.design = settings.design;
}

themeStore.subscribe(() => {
  apply();
  document.dispatchEvent(
    new CustomEvent("minasettings:change", {
      detail: { ...themeStore.get() },
    }),
  );
});

function get() {
  return { ...themeStore.get() };
}

function save(partial) {
  themeStore.set(normalize({ ...themeStore.get(), ...partial }));
  try {
    localStorage.setItem(KEY, JSON.stringify(themeStore.get()));
  } catch (e) {
    /* storage unavailable — keep in-memory only */
  }
  return get();
}

function reset() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    /* ignore */
  }
  themeStore.set({ ...DEFAULTS });
  return get();
}

function isDark() {
  const settings = themeStore.get();
  if (settings.theme === "auto") {
    return getSystemTheme() !== LIGHT_THEME;
  }
  if (settings.theme === LIGHT_THEME) return false;
  if (DARK_THEMES.includes(settings.theme)) return true;
  return false;
}

const subscribe = themeStore.subscribe;

apply();

if (typeof window !== "undefined" && window.matchMedia) {
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  const handler = () => {
    if (themeStore.get().theme === "auto") {
      apply();
      document.dispatchEvent(
        new CustomEvent("minasettings:change", {
          detail: { ...themeStore.get() },
        }),
      );
    }
  };
  if (mq.addEventListener) mq.addEventListener("change", handler);
  else if (mq.addListener) mq.addListener(handler);
}

export {
  DEFAULTS as defaults,
  THEMES as themes,
  DESIGNS as designs,
  LIGHT_THEME,
  DARK_THEME,
  getSystemTheme,
  resolveTheme,
  apply,
  save,
  reset,
  isDark,
  subscribe,
  get,
};
