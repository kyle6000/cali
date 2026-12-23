/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          chrome: '#111113',
          sidebar: '#161618',
          canvas: '#0E0E10',
          panel: '#1E1E22',
          hover: '#26262C',
          border: '#2A2A2F',
          active: '#4E52B5',
          teal: '#06B6D4',
          coral: '#EF4444',
          blue: '#3B82F6',
          emerald: '#22C55E',
          stageRed: '#F87171',
          stageGreen: '#4ADE80'
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
}
