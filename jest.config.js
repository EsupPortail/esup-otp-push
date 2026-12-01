const reactNativePreset = require('@react-native/jest-preset');

module.exports = {
  preset: '@react-native/jest-preset',
  transform: {
    ...reactNativePreset.transform,
    '^.+\\.(js|jsx|ts|tsx)$': 'babel-jest',
  },
};
