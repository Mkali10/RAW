import React, { useRef, useCallback, useEffect, KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, Mic, TrendingUp, Clock, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { useSearchStore } from "../../store/searchStore";
import { useSuggestions, useTrending } from "../../hooks/useSearch";

interface SearchBarProps {
  size?: "hero" | "compact";
  autoFocus?: boolean;
  className?: string;
}

export function SearchBar({ size = "hero", autoFocus = false, className }: SearchBarProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    query, setQuery,
    showSuggestions, setShowSuggestions,
    addToHistory, searchHistory,
  } = useSearchStore();

  const { data: suggestData } = useSuggestions(query, showSuggestions && query.length >= 2);
  const { data: trendingData } = useTrending();

  const suggestions = suggestData?.suggestions ?? [];
  const trending = trendingData?.queries.slice(0, 5) ?? [];
  const recentHistory = searchHistory.slice(0, 5);

  const doSearch = useCallback((q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    addToHistory(trimmed);
    setShowSuggestions(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }, [navigate, addToHistory, setShowSuggestions]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") doSearch(query);
    if (e.key === "Escape") setShowSuggestions(false);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [setShowSuggestions]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const showDropdown = showSuggestions && (suggestions.length > 0 || recentHistory.length > 0 || trending.length > 0);

  return (
    <div ref={containerRef} className={clsx("relative w-full", className)}>
      {/* Input container */}
      <div
        className={clsx(
          "flex items-center gap-2 bg-white dark:bg-surface-dark-2 border transition-all duration-200",
          "border-gray-200 dark:border-gray-700",
          showDropdown
            ? "rounded-t-2xl border-b-0 shadow-search"
            : "rounded-2xl",
          !showDropdown && "hover:border-brand-400 dark:hover:border-brand-500",
          size === "hero" ? "px-5 py-4" : "px-4 py-3"
        )}
      >
        <Search
          className={clsx(
            "shrink-0 text-gray-400 dark:text-gray-500",
            size === "hero" ? "w-5 h-5" : "w-4 h-4"
          )}
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
          onFocus={() => setShowSuggestions(true)}
          onKeyDown={onKeyDown}
          placeholder="Search anything…"
          autoComplete="off"
          spellCheck={false}
          className={clsx(
            "flex-1 bg-transparent outline-none text-gray-900 dark:text-white",
            "placeholder:text-gray-400 dark:placeholder:text-gray-500",
            size === "hero" ? "text-base md:text-lg" : "text-sm"
          )}
        />
        <AnimatePresence>
          {query && (
            <motion.button
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.1 }}
              onClick={() => { setQuery(""); inputRef.current?.focus(); }}
              className="shrink-0 p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <X className="w-4 h-4" />
            </motion.button>
          )}
        </AnimatePresence>
        <button
          onClick={() => doSearch(query)}
          className={clsx(
            "shrink-0 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-medium transition-colors",
            size === "hero" ? "px-5 py-2 text-sm" : "px-4 py-1.5 text-xs"
          )}
        >
          Search
        </button>
      </div>

      {/* Dropdown */}
      <AnimatePresence>
        {showDropdown && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className={clsx(
              "absolute top-full left-0 right-0 z-50",
              "bg-white dark:bg-surface-dark-2 border border-t-0",
              "border-gray-200 dark:border-gray-700 rounded-b-2xl shadow-xl",
              "max-h-96 overflow-y-auto"
            )}
          >
            {/* Suggestions */}
            {suggestions.length > 0 && (
              <SuggestionSection title={null} items={suggestions} icon={<Search className="w-3.5 h-3.5" />}
                onSelect={doSearch} query={query} />
            )}

            {/* Recent history */}
            {!query && recentHistory.length > 0 && (
              <SuggestionSection title="Recent" items={recentHistory} icon={<Clock className="w-3.5 h-3.5" />}
                onSelect={doSearch} query={query} />
            )}

            {/* Trending */}
            {!query && trending.length > 0 && (
              <SuggestionSection title="Trending" items={trending} icon={<TrendingUp className="w-3.5 h-3.5" />}
                onSelect={doSearch} query={query} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface SuggestionSectionProps {
  title: string | null;
  items: string[];
  icon: React.ReactNode;
  onSelect: (q: string) => void;
  query: string;
}

function SuggestionSection({ title, items, icon, onSelect, query }: SuggestionSectionProps) {
  return (
    <div className="py-2">
      {title && (
        <p className="px-4 py-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
          {title}
        </p>
      )}
      {items.map((item) => (
        <button
          key={item}
          onClick={() => onSelect(item)}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left
                     text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-surface-dark-3
                     transition-colors group"
        >
          <span className="text-gray-400 dark:text-gray-500 shrink-0">{icon}</span>
          <span className="flex-1 truncate">
            {highlightMatch(item, query)}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      ))}
    </div>
  );
}

function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold text-brand-600 dark:text-brand-400">
        {text.slice(idx, idx + query.length)}
      </span>
      {text.slice(idx + query.length)}
    </>
  );
}
