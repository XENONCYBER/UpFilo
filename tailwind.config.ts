import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        chart: {
          "1": "hsl(var(--chart-1) / <alpha-value>)",
          "2": "hsl(var(--chart-2) / <alpha-value>)",
          "3": "hsl(var(--chart-3) / <alpha-value>)",
          "4": "hsl(var(--chart-4) / <alpha-value>)",
          "5": "hsl(var(--chart-5) / <alpha-value>)",
        },
        paper: "hsl(var(--paper) / <alpha-value>)",
        wash: "hsl(var(--wash) / <alpha-value>)",
        ink: "hsl(var(--ink) / <alpha-value>)",
        fog: "hsl(var(--fog) / <alpha-value>)",
        line: "hsl(var(--line) / <alpha-value>)",
        accent: {
          DEFAULT: "hsl(var(--brand) / <alpha-value>)",
          deep: "hsl(var(--brand-deep) / <alpha-value>)",
          bright: "hsl(var(--brand-bright) / <alpha-value>)",
          soft: "hsl(var(--brand-soft) / <alpha-value>)",
          ink: "hsl(var(--brand-ink) / <alpha-value>)",
        },
        // Alias kept so `brand-*` classes keep working.
        brand: {
          DEFAULT: "hsl(var(--brand) / <alpha-value>)",
          deep: "hsl(var(--brand-deep) / <alpha-value>)",
          bright: "hsl(var(--brand-bright) / <alpha-value>)",
          soft: "hsl(var(--brand-soft) / <alpha-value>)",
          ink: "hsl(var(--brand-ink) / <alpha-value>)",
        },
        // Compat aliases — map old names to calm palette
        neomorphic: {
          bg: "hsl(var(--paper) / <alpha-value>)",
          surface: "hsl(var(--paper) / <alpha-value>)",
          text: "hsl(var(--ink) / <alpha-value>)",
          "text-secondary": "hsl(var(--fog) / <alpha-value>)",
          border: "hsl(var(--line) / <alpha-value>)",
        },
        "electric-blue": "hsl(var(--brand) / <alpha-value>)",
        "electric-purple": "hsl(var(--brand) / <alpha-value>)",
        "soft-green": "hsl(var(--brand) / <alpha-value>)",
        "warm-orange": "hsl(var(--sun) / <alpha-value>)",
        "coral-red": "hsl(var(--danger) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(26, 20, 12, 0.07)",
        pop: "0 8px 24px rgba(26, 20, 12, 0.16)",
        none: "none",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};
export default config;
