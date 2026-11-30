/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F8FAF8',
        card: '#FFFFFF',
        primary: {
          DEFAULT: '#25866B',
          hover: '#1E6E58',
          light: '#DFF3E9',
          mint: '#EFF8F2',
        },
        text: {
          primary: '#202923',
          secondary: '#77827B',
        },
        border: '#E8EEE9',
        highlight: '#F1F7F2',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        input: '12px',
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(32, 41, 35, 0.04), 0 1px 2px -1px rgba(32, 41, 35, 0.03)',
        card: '0 4px 16px -2px rgba(32, 41, 35, 0.05), 0 1px 3px 0 rgba(32, 41, 35, 0.03)',
      },
    },
  },
  plugins: [],
};
