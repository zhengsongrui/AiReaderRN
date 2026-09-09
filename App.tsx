/**
 * 应用根装配（V01 · 工程骨架）
 *
 * - 根容器：SafeAreaProvider 向上层页面提供安全区插值（状态栏 / 刘海 / 底部手势区）。
 * - 状态栏：浅色根背景搭配深色文字（dark-content），保证文字可读、观感一致。
 * - 启动直达「书架占位页」（ShelfScreen）：无导航、无其它可达页面。
 * - V02 起书架页在 ShelfScreen 内演进，本文件保持为最小根装配，不随业务膨胀。
 */

import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ShelfScreen from './src/screens/ShelfScreen';

/** 根背景色：书架页浅色基调；铺满整屏（含状态栏 / 刘海背后的区域） */
const ROOT_BACKGROUND_COLOR = '#F2F3F5';

function App() {
  return (
    <SafeAreaProvider>
      {/* 状态栏适配：深色文字，配合浅色根背景 */}
      <StatusBar barStyle="dark-content" />
      {/* 根容器：占满全屏并铺背景，页面内容在其上按安全区避让 */}
      <View style={styles.root}>
        <ShelfScreen />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ROOT_BACKGROUND_COLOR,
  },
});

export default App;
