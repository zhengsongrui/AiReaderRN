/**
 * 应用根装配
 *
 * - 路由：书架页与阅读页各自独立，跳转由 react-navigation 负责，
 *   根层只登记“有哪些页面”，不持有任何业务状态。
 * - 根容器：SafeAreaProvider 提供安全区插值，NavigationContainer 管理页面栈。
 * - 状态栏：浅色背景搭配深色文字（dark-content）。
 */

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { RootStackParamList } from './src/navigation/types/navigation.types';
import AiProofreadScreen from './src/screens/AiProofreadScreen';
import AudioManagerScreen from './src/screens/AudioManagerScreen';
import ReaderScreen from './src/screens/ReaderScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ShelfScreen from './src/screens/ShelfScreen';
import { initApp } from './src/services/common/appInit';

/** 根栈：书架、阅读、设置、音频管理与 AI 精校页 */
const Stack = createNativeStackNavigator<RootStackParamList>();

/** 根背景色：页面未铺满时的兜底色 */
const ROOT_BACKGROUND_COLOR = '#F2F3F5';

function App() {
  // APP 启动初始化：打开数据库并写入默认阅读设置；失败静默，不阻塞进入书架
  useEffect(() => {
    initApp().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      {/* 状态栏适配：深色文字，配合浅色背景 */}
      <StatusBar barStyle="dark-content" />
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Shelf"
          // 页面自带标题栏，因此关闭系统 header；底色统一在 contentStyle 里给
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: ROOT_BACKGROUND_COLOR },
          }}
        >
          <Stack.Screen name="Shelf" component={ShelfScreen} />
          <Stack.Screen name="Reader" component={ReaderScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="AudioManager" component={AudioManagerScreen} />
          <Stack.Screen name="AiProofread" component={AiProofreadScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;
