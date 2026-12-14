/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#f3f0ff", 100: "#e9e4ff", 500: "#7161ef", 600: "#5b4bdb", 700: "#4939bd" },
        ink: "#20212a",
      },
      boxShadow: {
        card: "0 5px 24px rgba(34, 30, 65, 0.055)",
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
