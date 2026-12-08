/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cyber: {
          950: '#090b10',
          900: '#0f131b',
          850: '#141923',
          800: '#1a202c',
          700: '#273042',
          600: '#374357',
          neonCyan: '#06b6d4',
          neonEmerald: '#10b981',
          neonViolet: '#8b5cf6',
          neonAmber: '#f59e0b',
          neonRose: '#f43f5e',
        },
      },
      fontFamily: {
        sans: ['var(--app-font, "Dancing Script")', 'cursive', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        display: ['var(--app-font, "Dancing Script")', 'cursive', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
