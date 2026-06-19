/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          50:  "#f0f4ff",
          100: "#dde5ff",
          200: "#c0ccff",
          300: "#93a7ff",
          400: "#6479ff",
          500: "#4154f5",  // primary
          600: "#3040e0",
          700: "#2632c7",
          800: "#232ba1",
          900: "#222980",
          950: "#151851",
        },
        surface: {
          DEFAULT: "#ffffff",
          dark:    "#0d0f14",
          "dark-2":"#13151c",
          "dark-3":"#1c1f2a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      boxShadow: {
        "card":      "0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.04)",
        "card-dark": "0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.2)",
        "search":    "0 4px 24px rgba(65,84,245,0.15)",
        "search-focus":"0 0 0 3px rgba(65,84,245,0.25), 0 4px 24px rgba(65,84,245,0.2)",
      },
      animation: {
        "fade-in":     "fadeIn 0.2s ease-out",
        "slide-up":    "slideUp 0.25s ease-out",
        "slide-down":  "slideDown 0.2s ease-out",
        "pulse-slow":  "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow":   "spin 2s linear infinite",
      },
      keyframes: {
        fadeIn:    { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        slideUp:   { "0%": { transform: "translateY(8px)", opacity: 0 },
                     "100%": { transform: "translateY(0)", opacity: 1 } },
        slideDown: { "0%": { transform: "translateY(-8px)", opacity: 0 },
                     "100%": { transform: "translateY(0)", opacity: 1 } },
      },
      backgroundImage: {
        "gradient-brand": "linear-gradient(135deg, #4154f5 0%, #7c3aed 100%)",
        "gradient-dark":  "linear-gradient(180deg, #0d0f14 0%, #13151c 100%)",
        "hero-pattern":   "radial-gradient(ellipse at 60% 0%, rgba(65,84,245,0.15) 0%, transparent 60%)",
      },
    },
  },
  plugins: [],
};
