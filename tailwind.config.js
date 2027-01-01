const token = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries([
        'page', 'surface', 'line', 'ink', 'soft', 'brand', 'on-brand', 'leaf', 'danger', 'night',
        'sleep', 'nursing', 'bottle', 'nappy', 'pump', 'tummy', 'wake',
        'card-sleep', 'card-nursing', 'card-bottle', 'card-nappy', 'card-pump', 'card-tummy', 'on-card', 'on-bottle',
      ].map(name => [name, token(name)])),
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'], title: ['var(--font-title)', 'serif'] },
    },
  },
  plugins: [],
};
