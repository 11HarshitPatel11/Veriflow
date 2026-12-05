module.exports = {
  'client/**/*.{js,jsx,ts,tsx}': (files) =>
    `npx --prefix client eslint --config client/eslint.config.js --fix ${files.map((f) => `"${f}"`).join(' ')}`,
};
