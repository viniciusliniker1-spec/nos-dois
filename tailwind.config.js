/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        vinho: { 950: '#190c15', 900: '#1f0f1a', 800: '#2b1624', 700: '#3a1e32', 600: '#4d2a42' },
        ambar: { DEFAULT: '#f2a65a', soft: '#f6c48f', deep: '#c9772b' },
        coral: { DEFAULT: '#ee7b6a', deep: '#c9533f' },
        creme: { DEFAULT: '#f7ecdc', dim: '#cdbfae', mute: '#9c8c86' },
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { xl2: '1.25rem', xl3: '1.75rem' },
      boxShadow: { suave: '0 10px 30px -12px rgba(0,0,0,.55)' },
    },
  },
  plugins: [],
}
