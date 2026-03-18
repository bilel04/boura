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
        primary: {
          DEFAULT: '#2d5f3f',
          light: '#3d7f5f',
          dark: '#1d4f2f',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#e8b4b8',
          light: '#f8d4d8',
          dark: '#d89498',
          foreground: '#1d4f2f',
        },
        accent: {
          DEFAULT: '#d4af37',
          light: '#e4cf67',
          dark: '#c49f27',
          foreground: '#1d4f2f',
        },
      },
      fontFamily: {
        heading: ['var(--font-playfair)', 'serif'],
        body: ['var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;