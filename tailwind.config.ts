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
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
        paper: "hsl(var(--paper))",
        wash: "hsl(var(--wash))",
        ink: "hsl(var(--ink))",
        fog: "hsl(var(--fog))",
        line: "hsl(var(--line))",
        accent: {
          DEFAULT: "hsl(var(--accent))",
          deep: "hsl(var(--accent-deep))",
          soft: "hsl(var(--accent-soft))",
          ink: "hsl(var(--accent-ink))",
        },
        // Kept so existing `pine-*` classes keep resolving to the
        // quieter accent palette rather than the old strong green.
        pine: {
          DEFAULT: "hsl(var(--accent))",
          deep: "hsl(var(--accent-deep))",
          soft: "hsl(var(--accent-soft))",
          ink: "hsl(var(--accent-ink))",
        },
        // Compat aliases — map old names to calm palette
        neomorphic: {
          bg: "hsl(var(--paper))",
          surface: "hsl(var(--paper))",
          text: "hsl(var(--ink))",
          "text-secondary": "hsl(var(--fog))",
          border: "hsl(var(--line))",
        },
        "electric-blue": "hsl(var(--accent))",
        "electric-purple": "hsl(var(--accent))",
        "soft-green": "hsl(var(--accent))",
        "warm-orange": "hsl(var(--sun))",
        "coral-red": "hsl(var(--danger))",
      },
      boxShadow: {
        card: "0 1px 2px rgba(27, 36, 32, 0.06)",
        pop: "0 8px 24px rgba(27, 36, 32, 0.12)",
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
