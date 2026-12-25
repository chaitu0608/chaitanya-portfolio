import { createContext, useContext } from "react";

export type ThemeMode = "light" | "dark" | "system";

export const STORAGE_KEY = "portfolio-theme";

type ThemeContextValue = {
  theme: ThemeMode;
  resolved: "light" | "dark";
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}

/** Inline script for index.html — prevents theme flash on load. */
export function getInitialThemeScript(): string {
  return `(function(){try{var k='${STORAGE_KEY}';var s=localStorage.getItem(k);var d;if(s==='light')d=false;else if(s==='dark')d=true;else if(s==='system')d=matchMedia('(prefers-color-scheme: dark)').matches;else d=true;document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){document.documentElement.classList.add('dark');document.documentElement.dataset.theme='dark';}})();`;
}
