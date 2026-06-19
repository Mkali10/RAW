import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sun, Moon, Monitor, Settings, LayoutDashboard, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { useSearchStore } from "../../store/searchStore";
import type { Theme } from "../../types";

interface NavbarProps {
  compact?: boolean;
}

const THEME_OPTIONS: { value: Theme; icon: React.FC<any>; label: string }[] = [
  { value: "light", icon: Sun, label: "Light" },
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "system", icon: Monitor, label: "System" },
];

export function Navbar({ compact = false }: NavbarProps) {
  const { theme, setTheme } = useSearchStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <header className={clsx(
      "sticky top-0 z-40 w-full backdrop-blur-xl",
      "bg-white/80 dark:bg-surface-dark/80",
      "border-b border-gray-100 dark:border-gray-800"
    )}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-brand flex items-center justify-center">
            <span className="text-white font-bold text-sm">G</span>
          </div>
          <span className="font-semibold text-gray-900 dark:text-white text-sm">
            GetKhojo
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/" label="Home" active={location.pathname === "/"} />
          <NavLink to="/search" label="Search" active={location.pathname.startsWith("/search")} />
          <NavLink to="/admin" label="Admin" active={location.pathname.startsWith("/admin")}
            icon={<LayoutDashboard className="w-3.5 h-3.5" />} />
        </nav>

        {/* Right controls */}
        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <div className="hidden sm:flex items-center bg-gray-100 dark:bg-surface-dark-3 rounded-lg p-0.5 gap-0.5">
            {THEME_OPTIONS.map(({ value, icon: Icon, label }) => (
              <button
                key={value}
                onClick={() => setTheme(value)}
                title={label}
                className={clsx(
                  "p-1.5 rounded-md transition-all",
                  theme === value
                    ? "bg-white dark:bg-surface-dark-2 shadow-sm text-brand-600 dark:text-brand-400"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <Link to="/settings"
            className="hidden sm:flex p-2 rounded-lg text-gray-500 dark:text-gray-400
                       hover:bg-gray-100 dark:hover:bg-surface-dark-3 transition-colors">
            <Settings className="w-4 h-4" />
          </Link>

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-surface-dark-3"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-surface-dark-2"
          >
            <div className="px-4 py-3 space-y-1">
              <MobileNavLink to="/" label="Home" onClick={() => setMobileOpen(false)} />
              <MobileNavLink to="/search" label="Search" onClick={() => setMobileOpen(false)} />
              <MobileNavLink to="/admin" label="Admin" onClick={() => setMobileOpen(false)} />
              <MobileNavLink to="/settings" label="Settings" onClick={() => setMobileOpen(false)} />
            </div>
            <div className="px-4 pb-3">
              <p className="text-xs text-gray-400 mb-2">Theme</p>
              <div className="flex gap-2">
                {THEME_OPTIONS.map(({ value, icon: Icon, label }) => (
                  <button key={value} onClick={() => setTheme(value)}
                    className={clsx(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-all",
                      theme === value
                        ? "border-brand-500 text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/20"
                        : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400"
                    )}>
                    <Icon className="w-3.5 h-3.5" />{label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function NavLink({ to, label, active, icon }: { to: string; label: string; active: boolean; icon?: React.ReactNode }) {
  return (
    <Link to={to} className={clsx(
      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all",
      active
        ? "bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 font-medium"
        : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-surface-dark-3"
    )}>
      {icon}{label}
    </Link>
  );
}

function MobileNavLink({ to, label, onClick }: { to: string; label: string; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick}
      className="block px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-300
                 hover:bg-gray-100 dark:hover:bg-surface-dark-3 transition-colors">
      {label}
    </Link>
  );
}
