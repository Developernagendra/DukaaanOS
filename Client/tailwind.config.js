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
          50: '#eefcf5',
          100: '#d7f7e6',
          200: '#b2edd0',
          300: '#7ddbb2',
          400: '#43c08f',
          500: '#1ea473',
          600: '#13835c',
          700: '#11684c',
          800: '#11533e',
          900: '#104535',
          950: '#04271d',
        },
        kirana: {
          saffron: '#f97316',
          dark: '#0f172a',
          surface: '#1e293b',
          border: '#334155',
          amber: '#d97706',
          blue: '#2563eb'
        }
      },
    },
  },
  plugins: [],
}
