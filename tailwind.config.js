/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          abyss: '#00033D',      // Deepest midnight navy
          night: '#02064a',      // Dark base
          navy: '#0600AB',       // Deep Royal Ultramarine
          electric: '#0033FF',   // Electric Blue
          violet: '#977DFF',     // Luminous Purple / Violet
          blossom: '#FFCCF2',    // Lilac Pink Accent
          mist: '#F2E6EE',       // Pale Soft Rose Tint
          card: 'rgba(6, 0, 171, 0.16)',
          cardHover: 'rgba(151, 125, 255, 0.18)',
          glass: 'rgba(255, 255, 255, 0.04)',
          border: 'rgba(151, 125, 255, 0.22)',
          borderGlow: 'rgba(0, 51, 255, 0.45)',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-g1': 'linear-gradient(135deg, #F2E6EE 0%, #977DFF 100%)',
        'gradient-g2': 'linear-gradient(135deg, #FFCCF2 0%, #977DFF 50%, #0033FF 100%)',
        'gradient-g3': 'linear-gradient(135deg, #977DFF 0%, #0033FF 50%, #0600AB 100%)',
        'gradient-g4': 'linear-gradient(135deg, #0033FF 0%, #0600AB 50%, #00033D 100%)',
        'gradient-hero': 'radial-gradient(ellipse at top, #0600AB 0%, #00033D 65%)',
        'gradient-glow': 'radial-gradient(circle at 50% 50%, rgba(151, 125, 255, 0.18) 0%, rgba(0, 3, 61, 0) 70%)',
      },
      boxShadow: {
        'glow-sm': '0 0 20px rgba(151, 125, 255, 0.25)',
        'glow-md': '0 0 35px rgba(0, 51, 255, 0.35)',
        'glow-lg': '0 0 55px rgba(151, 125, 255, 0.4)',
        'glow-violet': '0 10px 40px -10px rgba(151, 125, 255, 0.5)',
        'glow-blue': '0 10px 40px -10px rgba(0, 51, 255, 0.5)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        }
      }
    },
  },
  plugins: [],
}

