/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#008080',       // Primary brand colour — Dark Teal
          mint: '#E0F7F4',       // Secondary colour — Mint
          deep: '#004D4D',       // Deep teal
          ink: '#102E2C',        // Primary text
          muted: '#486865',      // Secondary muted teal-slate text
          bg: '#F5FBFA',         // Page background
          surface: '#FFFFFF',    // Card surfaces
          border: '#D1EAE6',     // Subtle thin border
          turquoise: '#2A9D8F',  // Muted turquoise for ambient hero gradient blending
        }
      },
      fontFamily: {
        sans: ['Manrope', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Plus Jakarta Sans', 'sans-serif'],
      },
      borderRadius: {
        'card': '12px',
        'panel': '16px',
      },
      boxShadow: {
        'subtle': '0 2px 10px -2px rgba(16, 46, 44, 0.05)',
        'elevated': '0 12px 32px -8px rgba(0, 77, 77, 0.12)',
        'hero-card': '0 20px 44px -12px rgba(0, 77, 77, 0.16)',
      }
    },
  },
  plugins: [],
}
