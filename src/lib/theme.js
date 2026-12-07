import { createStore } from "./createStore.js";

const KEY = "mina.settings";

const DEFAULTS = {
  theme: "auto",
};

const THEMES = ["auto", "light", "dark"];

const LIGHT_THEME = "light";
const DARK_THEME = "dark";

function normalizeTheme(value) {
  if (THEMES.includes(value)) return value;
  if (value === "daylight") return LIGHT_THEME;
  return DARK_THEME;
}

function getSystemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return DARK_THEME;
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? LIGHT_THEME
    : DARK_THEME;
}

function resolveTheme(theme) {
  if (theme === "auto") return getSystemTheme();
  return theme === LIGHT_THEME ? LIGHT_THEME : DARK_THEME;
}

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}

function normalize(raw) {
  return { theme: normalizeTheme((raw || {}).theme) };
}

export const themeStore = createStore(normalize(read()));

function apply() {
  const settings = themeStore.get();
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(settings.theme);
  root.dataset.themePref = settings.theme;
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
  return resolveTheme(themeStore.get().theme) === DARK_THEME;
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
