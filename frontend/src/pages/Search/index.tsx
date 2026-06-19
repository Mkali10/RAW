import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { SlidersHorizontal, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { SearchBar } from "../../components/SearchBar";
import { SearchResults } from "../../components/SearchResults";
import { useSearchResults } from "../../hooks/useSearch";
import { useSearchStore } from "../../store/searchStore";
import type { SortOption } from "../../types";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "relevance", label: "Most Relevant" },
  { value: "date", label: "Most Recent" },
  { value: "authority", label: "Most Authoritative" },
];

export default function SearchPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const rawQ = params.get("q") || "";
  const rawPage = Math.max(1, parseInt(params.get("page") || "1", 10));

  const { query, setQuery, filters, setFilters } = useSearchStore();
  const [showFilters, setShowFilters] = useState(false);

  // Sync URL query into store
  useEffect(() => {
    if (rawQ !== query) setQuery(rawQ);
  }, [rawQ]); // eslint-disable-line

  const { data, isLoading, isError, isFetching } = useSearchResults(rawQ, rawPage, rawQ.length >= 2);

  const setPage = (p: number) => {
    const sp = new URLSearchParams(params);
    sp.set("page", String(p));
    navigate(`/search?${sp.toString()}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totalPages = data?.total_pages ?? 1;

  return (
    <>
      <Helmet>
        <title>{rawQ ? `${rawQ} — GetKhojo` : "Search — GetKhojo"}</title>
      </Helmet>

      <div className="min-h-[calc(100vh-56px)] bg-white dark:bg-surface-dark">
        {/* Search header */}
        <div className="sticky top-14 z-30 bg-white/95 dark:bg-surface-dark/95 backdrop-blur
                        border-b border-gray-100 dark:border-gray-800 px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center gap-3">
            <SearchBar size="compact" className="flex-1" />
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={clsx(
                "shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition-all",
                showFilters
                  ? "border-brand-500 text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/20"
                  : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300"
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
            </button>
          </div>

          {/* Filters row */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="max-w-5xl mx-auto pt-3 flex flex-wrap gap-3">
                  {/* Sort */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 dark:text-gray-500">Sort:</span>
                    <div className="flex gap-1">
                      {SORT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => setFilters({ sort: opt.value })}
                          className={clsx(
                            "px-3 py-1 text-xs rounded-lg border transition-all",
                            filters.sort === opt.value
                              ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400"
                              : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Safe search */}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.safe}
                      onChange={(e) => setFilters({ safe: e.target.checked })}
                      className="w-3.5 h-3.5 accent-brand-500"
                    />
                    <span className="text-xs text-gray-500 dark:text-gray-400">Safe search</span>
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Results */}
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="max-w-2xl">
            {data ? (
              <SearchResults data={data} isLoading={isLoading || isFetching} isError={isError} />
            ) : isLoading ? (
              <SearchResults
                data={{ query: rawQ, total: 0, page: 1, per_page: 10, total_pages: 1, duration_ms: 0, results: [], related_searches: [], spell_suggestion: null }}
                isLoading
                isError={false}
              />
            ) : null}

            {/* Pagination */}
            {!isLoading && data && totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-10">
                <button
                  onClick={() => setPage(rawPage - 1)}
                  disabled={rawPage <= 1}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700
                             text-sm text-gray-600 dark:text-gray-400 disabled:opacity-40 disabled:cursor-not-allowed
                             hover:border-brand-400 hover:text-brand-600 dark:hover:text-brand-400 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>

                <div className="flex gap-1">
                  {buildPageRange(rawPage, totalPages).map((p, i) =>
                    p === "…" ? (
                      <span key={`ellipsis-${i}`} className="px-3 py-2 text-sm text-gray-400">…</span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPage(p as number)}
                        className={clsx(
                          "w-9 h-9 rounded-xl text-sm font-medium transition-all",
                          rawPage === p
                            ? "bg-brand-500 text-white"
                            : "border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-brand-400"
                        )}
                      >
                        {p}
                      </button>
                    )
                  )}
                </div>

                <button
                  onClick={() => setPage(rawPage + 1)}
                  disabled={rawPage >= totalPages}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700
                             text-sm text-gray-600 dark:text-gray-400 disabled:opacity-40 disabled:cursor-not-allowed
                             hover:border-brand-400 hover:text-brand-600 dark:hover:text-brand-400 transition-all"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function buildPageRange(current: number, total: number): (number | string)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | string)[] = [1];
  if (current > 3) pages.push("…");
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) pages.push(p);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}
