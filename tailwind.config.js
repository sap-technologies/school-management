/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff9f4',
          100: '#d7f1e3',
          200: '#b0e3cb',
          300: '#7bcfad',
          400: '#46b48c',
          500: '#229a71',
          600: '#167c5b',
          700: '#13634a',
          800: '#124e3c',
          900: '#104032',
          950: '#06241c',
        },
        accent: {
          50: '#fef8ee',
          100: '#fceccc',
          200: '#f9d692',
          300: '#f5b956',
          400: '#f19c2b',
          500: '#ec8210',
          600: '#ca620b',
          700: '#a2480d',
          800: '#833a12',
          900: '#6c3011',
          950: '#3d1606',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
