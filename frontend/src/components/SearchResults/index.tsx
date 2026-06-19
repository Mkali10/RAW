import React from "react";
import { motion } from "framer-motion";
import { Zap, AlertCircle, SearchX } from "lucide-react";
import { ResultCard } from "./ResultCard";
import type { SearchResponse } from "../../types";

interface SearchResultsProps {
  data: SearchResponse;
  isLoading: boolean;
  isError: boolean;
}

export function SearchResults({ data, isLoading, isError }: SearchResultsProps) {
  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
          Something went wrong
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          We couldn't fetch results. Please try again.
        </p>
      </div>
    );
  }

  if (!isLoading && data.results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <SearchX className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-4" />
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
          No results for &ldquo;{data.query}&rdquo;
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Try different keywords or check your spelling.
        </p>
        {data.related_searches.length > 0 && (
          <div className="mt-6">
            <p className="text-sm text-gray-500 mb-2">Try searching for:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {data.related_searches.map((q) => (
                <a
                  key={q}
                  href={`/search?q=${encodeURIComponent(q)}`}
                  className="px-3 py-1 text-sm bg-gray-100 dark:bg-surface-dark-3 rounded-full
                             text-gray-700 dark:text-gray-300 hover:bg-brand-50 dark:hover:bg-brand-900/20
                             hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {q}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Meta row */}
      <div className="flex items-center gap-2 mb-4 text-xs text-gray-400 dark:text-gray-500">
        <Zap className="w-3.5 h-3.5 text-brand-400" />
        <span>
          About <strong className="text-gray-600 dark:text-gray-300">{data.total.toLocaleString()}</strong> results
          {" "}({data.duration_ms}ms)
        </span>
      </div>

      {/* Skeleton while loading */}
      {isLoading ? (
        <div className="space-y-6">
          {[...Array(8)].map((_, i) => (
            <ResultSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div>
          {data.results.map((result, idx) => (
            <ResultCard key={result.id} result={result} position={idx} />
          ))}
        </div>
      )}

      {/* Related searches */}
      {!isLoading && data.related_searches.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800"
        >
          <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3">
            Related searches
          </p>
          <div className="flex flex-wrap gap-2">
            {data.related_searches.map((q) => (
              <a
                key={q}
                href={`/search?q=${encodeURIComponent(q)}`}
                className="px-3 py-1.5 text-sm bg-gray-50 dark:bg-surface-dark-3 rounded-lg
                           border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400
                           hover:border-brand-400 hover:text-brand-600 dark:hover:text-brand-400
                           transition-all"
              >
                {q}
              </a>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="py-4 border-b border-gray-100 dark:border-gray-800 animate-pulse">
      <div className="h-3 w-40 bg-gray-100 dark:bg-gray-800 rounded mb-2" />
      <div className="h-5 w-3/4 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded mb-1" />
      <div className="h-3 w-5/6 bg-gray-100 dark:bg-gray-800 rounded" />
    </div>
  );
}
