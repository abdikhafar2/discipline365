export type Theme = "dark" | "light";

const KEY = "d365-theme";

/** Applies the theme to the page and remembers it on this device so reloads do not flash. */
export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the saved profile still holds the choice.
  }
}

export function cachedTheme(): Theme {
  try {
    return window.localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}
