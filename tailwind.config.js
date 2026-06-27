/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060B18',
          900: '#0A1128',
          800: '#111A36',
          700: '#1C2541',
          600: '#3A506B',
        },
        cyan: {
          DEFAULT: '#00F0FF',
          glow: 'rgba(0, 240, 255, 0.4)',
        },
        mint: {
          DEFAULT: '#00FF87',
          glow: 'rgba(0, 255, 135, 0.4)',
        },
        neonRed: '#FF3B30',
        neonYellow: '#FFD200',
      },
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 15px rgba(0, 240, 255, 0.3)',
        'glow-mint': '0 0 15px rgba(0, 255, 135, 0.3)',
      }
    },
  },
  plugins: [],
}
