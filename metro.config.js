const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// 读取默认配置，追加 svg 转换配置时需基于它做合并
const defaultConfig = getDefaultConfig(__dirname);
const { assetExts, sourceExts } = defaultConfig.resolver;

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  transformer: {
    // svg 交给 react-native-svg-transformer 转成 React 组件，而不是静态资源
    babelTransformerPath: require.resolve(
      'react-native-svg-transformer/react-native',
    ),
  },
  resolver: {
    // svg 从静态资源后缀移除，改为可导入的源码后缀
    assetExts: assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...sourceExts, 'svg'],
  },
};

module.exports = mergeConfig(defaultConfig, config);
