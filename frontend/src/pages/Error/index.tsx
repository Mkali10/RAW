import React from "react";
import { Link, useRouteError, isRouteErrorResponse } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, ArrowLeft, AlertTriangle, ServerCrash } from "lucide-react";

export function ErrorPage() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4
                    bg-gray-50 dark:bg-surface-dark text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md"
      >
        <div className="w-20 h-20 rounded-2xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center mx-auto mb-6">
          {is404
            ? <AlertTriangle className="w-10 h-10 text-red-400" />
            : <ServerCrash className="w-10 h-10 text-red-400" />}
        </div>

        <h1 className="text-6xl font-bold text-gray-900 dark:text-white mb-2">
          {is404 ? "404" : "500"}
        </h1>
        <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-4">
          {is404 ? "Page not found" : "Internal server error"}
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mb-8">
          {is404
            ? "The page you're looking for doesn't exist or has been moved."
            : "Something went wrong on our end. We're working on it."}
        </p>

        <div className="flex items-center justify-center gap-3">
          <Link to="/"
            className="flex items-center gap-2 px-5 py-2.5 bg-brand-500 hover:bg-brand-600
                       text-white rounded-xl text-sm font-medium transition-colors">
            <Home className="w-4 h-4" /> Go home
          </Link>
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 dark:border-gray-700
                       text-gray-700 dark:text-gray-300 rounded-xl text-sm font-medium
                       hover:bg-gray-100 dark:hover:bg-surface-dark-3 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Go back
          </button>
        </div>
      </motion.div>
    </div>
  );
}
