import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#2D6A4F',
          'green-light': '#52B788',
          'green-dark': '#1B4332',
          gold: '#D4A017',
        },
      },
    },
  },
  plugins: [],
} satisfies Config
