import type { Config } from "tailwindcss";

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Surfaces: shell is the desk, paper is the sheet on it.
        shell: token("shell"),
        paper: token("paper"),
        wash: token("wash"),
        raised: token("raised"),
        // Text and rules
        ink: token("ink"),
        fog: token("fog"),
        line: token("line"),
        // One accent, for actions, selection and focus
        brand: {
          DEFAULT: token("brand"),
          hover: token("brand-hover"),
          deep: token("brand-deep"),
          soft: token("brand-soft"),
          ink: token("brand-ink"),
        },
        danger: {
          DEFAULT: token("danger"),
          deep: token("danger-deep"),
          soft: token("danger-soft"),
          ink: token("danger-ink"),
        },
        online: token("online"),
        away: token("away"),
        // File kinds. Used only by the file glyph and its cards.
        kind: {
          image: token("kind-image"),
          video: token("kind-video"),
          audio: token("kind-audio"),
          pdf: token("kind-pdf"),
          text: token("kind-text"),
          code: token("kind-code"),
          archive: token("kind-archive"),
          file: token("kind-file"),
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SF Mono", "Cascadia Code", "Menlo", "monospace"],
      },
      fontSize: {
        meta: ["0.8125rem", { lineHeight: "1.125rem" }],
        body: ["0.9375rem", { lineHeight: "1.4375rem" }],
      },
      boxShadow: {
        pop: "0 12px 32px -8px hsl(var(--shadow) / 0.28), 0 2px 6px hsl(var(--shadow) / 0.1)",
      },
      borderRadius: {
        lg: "0.625rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      keyframes: {
        "sheet-in": {
          from: { opacity: "0", transform: "translateY(6px) scale(0.985)" },
          to: { opacity: "1", transform: "none" },
        },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: {
        "sheet-in": "sheet-in 180ms cubic-bezier(0.16, 1, 0.3, 1)",
        "fade-in": "fade-in 140ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
