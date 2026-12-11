/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        agri: {
          deep: '#14532D',
          forest: '#166534',
          fresh: '#22C55E',
          emerald: '#16A34A',
          mint: '#ECFDF5',
          mist: '#F4FAF6',
          sage: '#D1FAE5',
          charcoal: '#1E293B',
          slate: '#475569',
          yellow: '#FACC15',
          softYellow: '#FEF9C3',
          amber: '#D97706',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(20, 83, 45, 0.06), 0 1px 4px -1px rgba(20, 83, 45, 0.04)',
        soft: '0 10px 35px -5px rgba(20, 83, 45, 0.08)',
      },
    },
  },
  plugins: [],
};
