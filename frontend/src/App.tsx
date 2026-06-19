import React, { useEffect } from "react";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "react-hot-toast";
import { Navbar } from "./components/Navbar";
import { useSearchStore } from "./store/searchStore";
import { ErrorPage } from "./pages/Error";

// Lazy load pages
const HomePage   = React.lazy(() => import("./pages/Home"));
const SearchPage = React.lazy(() => import("./pages/Search"));
const AdminPage  = React.lazy(() => import("./pages/Admin"));

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60,
      refetchOnWindowFocus: false,
    },
  },
});

function Layout() {
  const { theme, setTheme } = useSearchStore();

  useEffect(() => {
    setTheme(theme);
    // Listen for system theme changes
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => { if (theme === "system") setTheme("system"); };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme, setTheme]);

  return (
    <div className="min-h-screen bg-white dark:bg-surface-dark text-gray-900 dark:text-white font-sans">
      <Navbar />
      <React.Suspense fallback={<PageLoader />}>
        <Outlet />
      </React.Suspense>
      <Toaster
        position="bottom-right"
        toastOptions={{
          className: "text-sm",
          style: { borderRadius: "12px", fontSize: "14px" },
        }}
      />
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "search", element: <SearchPage /> },
      { path: "admin", element: <AdminPage /> },
      { path: "*", element: <ErrorPage /> },
    ],
  },
]);

export default function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={qc}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelmetProvider>
  );
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-[calc(100vh-56px)]">
      <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-500 rounded-full animate-spin" />
    </div>
  );
}
