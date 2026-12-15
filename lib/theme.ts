export const THEME_STORAGE_KEY = "bilkent-comms-theme";
export type Theme = "light" | "dark";

export function resolveTheme(preference: string | null, systemDark: boolean): Theme {
  return preference === "light" || preference === "dark" ? preference : systemDark ? "dark" : "light";
}

// Trusted, static script only. It runs in <head> before content is painted.
// Do not add user-controlled values to this script.
export const THEME_BOOTSTRAP = `(function(){var t=null;try{t=localStorage.getItem("bilkent-comms-theme")}catch(e){}var d=typeof matchMedia==="function"&&matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.setAttribute("data-theme",t==="light"||t==="dark"?t:d?"dark":"light")})()`;

// Self-contained fallbacks also need these colors when the root stylesheet fails.
export const THEME_FALLBACK_CSS = `:root{color-scheme:light;--background:#f7f8fc;--foreground:#0f172a;--surface:#ffffff;--muted:#475569;--border:#e2e8f0;--accent:#4f46e5}[data-theme=dark]{color-scheme:dark;--background:#0b1120;--foreground:#e2e8f0;--surface:#0f172a;--muted:#cbd5e1;--border:#334155;--accent:#a5b4fc}`;

export function getTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function storedTheme(): string | null {
  try { return localStorage.getItem(THEME_STORAGE_KEY); } catch { return null; }
}

export function setTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme",theme);
  try { localStorage.setItem(THEME_STORAGE_KEY,theme); } catch { /* Still switch when storage is unavailable. */ }
  window.dispatchEvent(new Event("theme:change"));
}

export function subscribeTheme(notify: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const refresh = () => {
    document.documentElement.setAttribute("data-theme",resolveTheme(storedTheme(),media.matches));
    notify();
  };
  const storage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) refresh();
  };
  media.addEventListener("change",refresh);
  window.addEventListener("storage",storage);
  window.addEventListener("theme:change",notify);
  // A preference or OS change may occur between the bootstrap and hydration.
  refresh();
  return () => {
    media.removeEventListener("change",refresh);
    window.removeEventListener("storage",storage);
    window.removeEventListener("theme:change",notify);
  };
}
