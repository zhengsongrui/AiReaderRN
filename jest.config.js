module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // svg 导入统一映射为空 View 占位，测试环境不执行 SVG 转换
  moduleNameMapper: {
    '\\.svg$': '<rootDir>/__mocks__/svgMock.js',
  },
  // react-navigation 与 react-native-screens 以 ESM 形式发布，
  // 需要交给 babel 转换，否则 jest 会因 export 语法报错
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|react-native-svg)/)',
  ],
};
