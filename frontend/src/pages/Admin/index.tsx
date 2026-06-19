import React, { useState } from "react";
import { Helmet } from "react-helmet-async";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Database, Search, Users, Clock, RefreshCw, Plus, TrendingUp, Zap, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";
import clsx from "clsx";
import toast from "react-hot-toast";
import { adminAPI, analyticsAPI } from "../../utils/api";

export default function AdminPage() {
  const qc = useQueryClient();
  const [indexUrl, setIndexUrl] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "pages" | "users" | "analytics">("overview");

  const { data: stats } = useQuery({ queryKey: ["admin-stats"], queryFn: adminAPI.stats, refetchInterval: 30_000 });
  const { data: topQueries } = useQuery({ queryKey: ["admin-top-queries"], queryFn: () => analyticsAPI.topQueries("24h", 10) });
  const { data: perfData } = useQuery({ queryKey: ["admin-perf"], queryFn: analyticsAPI.performance });
  const { data: pages } = useQuery({ queryKey: ["admin-pages"], queryFn: () => adminAPI.listPages(), enabled: activeTab === "pages" });
  const { data: users } = useQuery({ queryKey: ["admin-users"], queryFn: () => adminAPI.listUsers(), enabled: activeTab === "users" });

  const indexMutation = useMutation({
    mutationFn: (url: string) => adminAPI.indexUrl(url),
    onSuccess: () => { toast.success("URL queued for indexing"); setIndexUrl(""); },
    onError: () => toast.error("Failed to queue URL"),
  });

  const reindexMutation = useMutation({
    mutationFn: adminAPI.reindex,
    onSuccess: () => { toast.success("Full reindex started"); qc.invalidateQueries({ queryKey: ["admin-stats"] }); },
  });

  const STAT_CARDS = [
    { icon: Database, label: "Total Pages", value: stats?.pages_total?.toLocaleString() ?? "—", color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20" },
    { icon: Search, label: "Indexed Pages", value: stats?.pages_indexed?.toLocaleString() ?? "—", color: "text-green-500", bg: "bg-green-50 dark:bg-green-900/20" },
    { icon: TrendingUp, label: "Queries (24h)", value: stats?.queries_24h?.toLocaleString() ?? "—", color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-900/20" },
    { icon: Clock, label: "Queue Pending", value: stats?.queue_pending?.toLocaleString() ?? "—", color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-900/20" },
  ];

  return (
    <>
      <Helmet><title>Admin — GetKhojo</title></Helmet>

      <div className="min-h-[calc(100vh-56px)] bg-gray-50 dark:bg-surface-dark">
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">GetKhojo Search Engine Management</p>
            </div>
            <button
              onClick={() => reindexMutation.mutate()}
              disabled={reindexMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white
                         rounded-xl text-sm font-medium transition-colors disabled:opacity-60"
            >
              <RefreshCw className={clsx("w-4 h-4", reindexMutation.isPending && "animate-spin")} />
              Full Reindex
            </button>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {STAT_CARDS.map(({ icon: Icon, label, value, color, bg }) => (
              <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-surface-dark-2 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 shadow-card">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
              </motion.div>
            ))}
          </div>

          {/* Performance row */}
          {perfData && (
            <div className="bg-white dark:bg-surface-dark-2 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 shadow-card mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Zap className="w-4 h-4 text-yellow-500" />
                <h2 className="font-semibold text-gray-900 dark:text-white text-sm">Search Performance (24h)</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: "P50", value: `${Math.round(perfData.p50_ms)}ms` },
                  { label: "P95", value: `${Math.round(perfData.p95_ms)}ms` },
                  { label: "P99", value: `${Math.round(perfData.p99_ms)}ms` },
                  { label: "Avg", value: `${Math.round(perfData.avg_ms)}ms` },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="text-xs text-gray-400 dark:text-gray-500">{label}</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Index URL */}
          <div className="bg-white dark:bg-surface-dark-2 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 shadow-card mb-8">
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm mb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-brand-500" /> Index a URL
            </h2>
            <div className="flex gap-3">
              <input
                value={indexUrl}
                onChange={(e) => setIndexUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && indexUrl && indexMutation.mutate(indexUrl)}
                placeholder="https://example.com"
                className="flex-1 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700
                           bg-gray-50 dark:bg-surface-dark-3 text-sm text-gray-900 dark:text-white
                           placeholder:text-gray-400 outline-none focus:border-brand-400 transition-colors"
              />
              <button
                onClick={() => indexUrl && indexMutation.mutate(indexUrl)}
                disabled={!indexUrl || indexMutation.isPending}
                className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm
                           font-medium transition-colors disabled:opacity-60"
              >
                Index
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-4">
            {(["overview", "pages", "users", "analytics"] as const).map((tab) => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={clsx(
                  "px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize",
                  activeTab === tab
                    ? "bg-brand-500 text-white"
                    : "bg-white dark:bg-surface-dark-2 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400"
                )}>
                {tab}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="bg-white dark:bg-surface-dark-2 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
            {activeTab === "overview" && topQueries && (
              <div className="p-5">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-4 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-purple-500" /> Top Queries (24h)
                </h3>
                <div className="space-y-2">
                  {topQueries.map((q: any, i: number) => (
                    <div key={q.query_normalized} className="flex items-center gap-3 py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                      <span className="text-xs font-mono text-gray-400 w-6 text-right">{i + 1}</span>
                      <span className="flex-1 text-sm text-gray-800 dark:text-gray-200 truncate">{q.query_normalized}</span>
                      <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">{q.cnt}×</span>
                      <span className="text-xs text-gray-400">{Math.round(q.avg_duration_ms)}ms</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "pages" && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-surface-dark-3">
                    <tr>
                      {["ID", "Domain", "Title", "Score", "Indexed", "Last Crawled"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(pages || []).map((p: any) => (
                      <tr key={p.id} className="border-t border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-surface-dark-3">
                        <td className="px-4 py-3 font-mono text-xs text-gray-400">{p.id}</td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{p.domain}</td>
                        <td className="px-4 py-3 text-gray-800 dark:text-gray-200 max-w-xs truncate">{p.title}</td>
                        <td className="px-4 py-3 text-brand-600 dark:text-brand-400 font-mono">{p.rank_score?.toFixed(3)}</td>
                        <td className="px-4 py-3">
                          <span className={clsx("px-2 py-0.5 rounded-full text-xs", p.is_indexed ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-500")}>
                            {p.is_indexed ? "Yes" : "No"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400">{p.last_crawled_at ? new Date(p.last_crawled_at).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "users" && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-surface-dark-3">
                    <tr>
                      {["ID", "Email", "Role", "Active", "Searches", "Joined"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(users || []).map((u: any) => (
                      <tr key={u.id} className="border-t border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-surface-dark-3">
                        <td className="px-4 py-3 font-mono text-xs text-gray-400">{u.id}</td>
                        <td className="px-4 py-3 text-gray-800 dark:text-gray-200">{u.email}</td>
                        <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-xs bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">{u.role}</span></td>
                        <td className="px-4 py-3"><span className={clsx("px-2 py-0.5 rounded-full text-xs", u.is_active ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-600")}>{u.is_active ? "Yes" : "No"}</span></td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{u.total_searches}</td>
                        <td className="px-4 py-3 text-xs text-gray-400">{new Date(u.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "analytics" && <AnalyticsTab />}
          </div>
        </div>
      </div>
    </>
  );
}

function AnalyticsTab() {
  const [period, setPeriod] = useState<"1h" | "24h" | "7d" | "30d">("24h");
  const { data: zeroData } = useQuery({ queryKey: ["zero-results", period], queryFn: () => analyticsAPI.zeroResults(period) });

  return (
    <div className="p-5">
      <div className="flex gap-2 mb-4">
        {(["1h", "24h", "7d", "30d"] as const).map(p => (
          <button key={p} onClick={() => setPeriod(p)}
            className={clsx("px-3 py-1 rounded-lg text-xs border transition-all",
              period === p ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400" : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400"
            )}>{p}</button>
        ))}
      </div>
      <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-3">Zero-Result Queries</h3>
      <div className="space-y-2">
        {(zeroData || []).map((q: any) => (
          <div key={q.query_normalized} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
            <span className="text-sm text-gray-700 dark:text-gray-300">{q.query_normalized}</span>
            <span className="text-xs text-red-500 font-semibold">{q.cnt} searches</span>
          </div>
        ))}
        {!zeroData?.length && <p className="text-sm text-gray-400">No zero-result queries in this period.</p>}
      </div>
    </div>
  );
}
