import React from "react";
import { ExternalLink, Globe } from "lucide-react";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import type { SearchResult } from "../../types";
import { useRecordClick } from "../../hooks/useSearch";
import { useSearchStore } from "../../store/searchStore";

interface ResultCardProps {
  result: SearchResult;
  position: number;
}

export function ResultCard({ result, position }: ResultCardProps) {
  const { query } = useSearchStore();
  const { mutate: recordClick } = useRecordClick();

  const handleClick = (e: React.MouseEvent) => {
    // Fire-and-forget click recording
    recordClick({ page_id: result.id, query, position });
  };

  const displayUrl = result.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const breadcrumb = displayUrl.split("/").slice(0, 3).join(" › ");

  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: position * 0.03 }}
      className="group"
    >
      <div className="py-4 border-b border-gray-100 dark:border-gray-800 last:border-0">
        {/* Domain row */}
        <div className="flex items-center gap-2 mb-1">
          {result.favicon_url ? (
            <img
              src={result.favicon_url}
              alt=""
              className="w-4 h-4 rounded-sm object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <Globe className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          )}
          <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs">
            {breadcrumb}
          </span>
        </div>

        {/* Title */}
        <a
          href={result.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className="block text-base md:text-lg font-medium text-brand-600 dark:text-brand-400
                     hover:underline group-hover:text-brand-700 dark:group-hover:text-brand-300
                     transition-colors mb-1 leading-snug"
        >
          {result.title}
        </a>

        {/* Snippet / Description */}
        {(result.snippet || result.description) && (
          <p
            className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-3"
            dangerouslySetInnerHTML={{ __html: result.snippet || result.description || "" }}
          />
        )}

        {/* Footer meta */}
        <div className="flex items-center gap-3 mt-1.5">
          {result.last_crawled_at && (
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {formatDistanceToNow(new Date(result.last_crawled_at), { addSuffix: true })}
            </span>
          )}
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClick}
            className="ml-auto flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500
                       hover:text-brand-500 dark:hover:text-brand-400 transition-colors opacity-0
                       group-hover:opacity-100"
          >
            Visit <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </motion.article>
  );
}
