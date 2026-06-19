import React from "react";
import { motion } from "framer-motion";
import { Zap, Shield, Globe, TrendingUp, ArrowRight } from "lucide-react";
import { HelmetProvider, Helmet } from "react-helmet-async";
import { SearchBar } from "../../components/SearchBar";
import { useTrending } from "../../hooks/useSearch";
import { useNavigate } from "react-router-dom";

export default function HomePage() {
  const { data: trendingData } = useTrending();
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>GetKhojo — Search Everything</title>
        <meta name="description" content="GetKhojo is a fast, modern search engine. Find anything instantly." />
      </Helmet>

      <main className="min-h-[calc(100vh-56px)] flex flex-col">
        {/* Hero */}
        <section className="flex-1 flex flex-col items-center justify-center px-4 py-16 md:py-24
                            bg-hero-pattern dark:bg-gradient-dark relative overflow-hidden">
          {/* Background glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px]
                          bg-brand-500/5 dark:bg-brand-500/10 blur-3xl rounded-full pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-3xl mx-auto text-center relative z-10"
          >
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full
                         bg-brand-50 dark:bg-brand-900/30 border border-brand-200 dark:border-brand-700
                         text-brand-700 dark:text-brand-300 text-xs font-medium mb-6"
            >
              <Zap className="w-3.5 h-3.5" />
              Lightning-fast search · v2.0
            </motion.div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-gray-900 dark:text-white
                           leading-tight tracking-tight mb-4">
              Search{" "}
              <span className="text-transparent bg-clip-text bg-gradient-brand">
                everything
              </span>
              , instantly.
            </h1>

            <p className="text-base md:text-lg text-gray-500 dark:text-gray-400 mb-10 max-w-xl mx-auto">
              GetKhojo indexes the web and surfaces the most relevant results in milliseconds.
            </p>

            {/* Search bar */}
            <SearchBar size="hero" autoFocus className="mb-6" />

            {/* Trending */}
            {trendingData && trendingData.queries.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="flex flex-wrap items-center justify-center gap-2"
              >
                <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Trending:
                </span>
                {trendingData.queries.slice(0, 6).map((q) => (
                  <button
                    key={q}
                    onClick={() => navigate(`/search?q=${encodeURIComponent(q)}`)}
                    className="px-3 py-1 text-xs rounded-full bg-gray-100 dark:bg-surface-dark-3
                               text-gray-600 dark:text-gray-400 hover:bg-brand-50 dark:hover:bg-brand-900/20
                               hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </motion.div>
            )}
          </motion.div>
        </section>

        {/* Features strip */}
        <section className="py-12 px-4 border-t border-gray-100 dark:border-gray-800
                            bg-white dark:bg-surface-dark-2">
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                icon: Zap,
                color: "text-yellow-500",
                bg: "bg-yellow-50 dark:bg-yellow-900/20",
                title: "Under 100ms",
                desc: "Results served from cache in under 100ms. FTS with multi-factor ranking for fresh queries.",
              },
              {
                icon: Globe,
                color: "text-blue-500",
                bg: "bg-blue-50 dark:bg-blue-900/20",
                title: "Billions indexed",
                desc: "Our crawler respects robots.txt and indexes millions of pages with incremental updates.",
              },
              {
                icon: Shield,
                color: "text-green-500",
                bg: "bg-green-50 dark:bg-green-900/20",
                title: "Privacy first",
                desc: "No tracking. No ads. Your searches stay yours. Safe search enabled by default.",
              },
            ].map(({ icon: Icon, color, bg, title, desc }) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4 }}
                className="flex gap-4 p-5 rounded-2xl border border-gray-100 dark:border-gray-800
                           bg-white dark:bg-surface-dark-3 shadow-card"
              >
                <div className={`shrink-0 w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-1">{title}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
