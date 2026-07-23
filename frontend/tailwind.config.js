/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      colors: {
        // Neutral scale — real dark-mode values (radix-slate-style: 1 = base
        // background, 12 = primary text).
        slate: {
          1: "#111113",
          2: "#18191b",
          3: "#212225",
          4: "#272a2d",
          5: "#2e3135",
          6: "#363a3f",
          7: "#43484e",
          8: "#5a6169",
          9: "#696e77",
          10: "#777b84",
          11: "#b0b4ba",
          12: "#edeef0",
        },
        page: "#111113",
        surface: "#18191b",
        surface2: "#212225",
        ink: {
          primary: "#edeef0",
          secondary: "#b0b4ba",
          muted: "#777b84",
        },
        border: {
          hairline: "#2e3135",
          strong: "#43484e",
        },
        brand: {
          DEFAULT: "#c8ff00",
          dim: "#a3d400",
        },
        status: {
          good: "#00bf6f",
          "good-text": "#34dfaa",
          warning: "#e5a000",
          "warning-text": "#ffab00",
          critical: "#ff2d55",
          info: "#4d8dff",
        },
      },
    },
  },
  plugins: [],
};
