/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#237A45',
          dark: '#164B32',
          light: '#E8F5E9',
          cream: '#FFFDF5',
          yellow: '#F4C95D',
          amber: '#D97706',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Telugu"', '"Inter"', 'system-ui', 'sans-serif'],
        telugu: ['"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
        latin: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(22, 75, 50, 0.14)',
        card: '0 4px 20px -8px rgba(22, 75, 50, 0.10)',
      },
    },
  },
  plugins: [],
};
