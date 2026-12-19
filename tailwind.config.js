/** @type {import('tailwindcss').Config} */
// Design system: as cores que mudam com o tema vêm de variáveis CSS (src/index.css),
// para que claro e escuro sejam definidos num lugar só.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
      colors: {
        // Cor de destaque: dourado escuro no claro, champagne no escuro. "on" = texto sobre ela.
        primary: { DEFAULT: v("primary"), hover: v("primary-hover"), soft: v("primary-soft"), on: v("on-primary") },
        page: v("page"),
        surface: v("surface"),
        raised: v("raised"),
        card: v("card"),
        line: v("line"),
        ink: { DEFAULT: v("ink"), muted: v("ink-muted") },
        // Paleta fixa da marca
        navy: { 950: "#0A172C", 900: "#12243E", 800: "#203451" },
        champagne: { DEFAULT: "#E9D2A1", deep: "#8A6A2F" },
        silver: "#C9D1DC",
        emerald: { DEFAULT: "#3FB58A", deep: "#1E7A5A" },
      },
      boxShadow: {
        soft: "0 1px 2px rgb(10 23 44 / 0.06), 0 8px 24px -12px rgb(10 23 44 / 0.18)",
        tile: "0 1px 0 rgb(255 255 255 / 0.08) inset, 0 10px 24px -10px rgb(4 10 22 / 0.55)",
      },
      borderRadius: { tile: "26px" },
    },
  },
  plugins: [],
};
