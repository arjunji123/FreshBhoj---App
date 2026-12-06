module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // `void promise()` is the intentional fire-and-forget idiom in this codebase.
    'no-void': ['warn', { allowAsStatement: true }],
  },
  overrides: [
    {
      files: ['jest.setup.js', '__tests__/**/*.{js,ts,tsx}'],
      env: { jest: true },
    },
  ],
};
