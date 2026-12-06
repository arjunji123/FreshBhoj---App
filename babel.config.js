const isProd = process.env.NODE_ENV === 'production' || process.env.BABEL_ENV === 'production';

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        root: ['./src'],
        alias: {
          '@app': './src/app',
          '@components': './src/components',
          '@features': './src/features',
          '@utils': './src/utils',
          '@assets': './assets',
          '@animations': './src/animations',
          '@api': './src/api',
        },
      },
    ],
    '@babel/plugin-transform-export-namespace-from',
    // Release only: console.log/info/debug cost JS-thread time (and leak data); error/warn stay for crash reports.
    ...(isProd ? [['transform-remove-console', { exclude: ['error', 'warn'] }]] : []),
    // Must stay last.
    'react-native-reanimated/plugin',
  ],
};
