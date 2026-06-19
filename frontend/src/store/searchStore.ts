import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SearchFilters, Theme } from "../types";

const DEFAULT_FILTERS: SearchFilters = {
  sort: "relevance",
  type: "web",
  safe: true,
};

interface SearchStore {
  // Theme
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (t: Theme) => void;

  // Search state
  query: string;
  setQuery: (q: string) => void;
  filters: SearchFilters;
  setFilters: (f: Partial<SearchFilters>) => void;
  resetFilters: () => void;

  // History (local, max 50)
  searchHistory: string[];
  addToHistory: (q: string) => void;
  clearHistory: () => void;
  removeFromHistory: (q: string) => void;

  // Suggestions dropdown
  showSuggestions: boolean;
  setShowSuggestions: (v: boolean) => void;

  // Session ID for click tracking
  sessionId: string;
}

const generateSessionId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const resolveTheme = (t: Theme): "light" | "dark" => {
  if (t === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return t;
};

export const useSearchStore = create<SearchStore>()(
  persist(
    (set, get) => ({
      theme: "system",
      resolvedTheme: resolveTheme("system"),

      setTheme: (t) => {
        const resolved = resolveTheme(t);
        document.documentElement.classList.toggle("dark", resolved === "dark");
        set({ theme: t, resolvedTheme: resolved });
      },

      query: "",
      setQuery: (q) => set({ query: q }),

      filters: DEFAULT_FILTERS,
      setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
      resetFilters: () => set({ filters: DEFAULT_FILTERS }),

      searchHistory: [],
      addToHistory: (q) => {
        const h = get().searchHistory.filter((x) => x !== q);
        set({ searchHistory: [q, ...h].slice(0, 50) });
      },
      clearHistory: () => set({ searchHistory: [] }),
      removeFromHistory: (q) =>
        set((s) => ({ searchHistory: s.searchHistory.filter((x) => x !== q) })),

      showSuggestions: false,
      setShowSuggestions: (v) => set({ showSuggestions: v }),

      sessionId: generateSessionId(),
    }),
    {
      name: "getkhojo-store",
      partialize: (s) => ({
        theme: s.theme,
        filters: s.filters,
        searchHistory: s.searchHistory,
        sessionId: s.sessionId,
      }),
    }
  )
);
