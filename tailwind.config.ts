import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/app/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: "var(--canvas)",
        canvas2: "var(--canvas-2)",
        canvas3: "var(--canvas-3)",
        surface: "var(--surface)",
        "surface-solid": "var(--surface-solid)",
        line: "var(--line)",
        "line-strong": "var(--line-strong)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        faint: "var(--faint)",
        accent: "var(--accent)",
        "accent-2": "var(--accent-2)",
        navy: "var(--navy)",
        ok: "var(--ok)",
        warn: "var(--warn)",
        bad: "var(--bad)",
        hydro: "var(--hydro)",
        bim: "var(--bim)",
      },
      borderRadius: {
        tech: "8px",
        hud: "12px",
      },
      backdropBlur: {
        glass: "20px",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      transitionTimingFunction: {
        engineering: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
