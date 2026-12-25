/**
 * 系统设置页
 *
 * - 独立页面：从书架页右上角或阅读页顶栏右上角进入。
 * - 顶部返回 + 标题，下方 tab 栏；当前有「听书设置」与「缓存管理」两个 tab，后续可追加。
 * - 本文件只做页面骨架与 tab 切换，具体设置项放在 ListenSettingsTab / CacheManagerTab 模块。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RootStackParamList } from '../../navigation/types/navigation.types';
import CacheManagerTab from './modules/CacheManagerTab';
import ListenSettingsTab from './modules/ListenSettingsTab';
import { styles } from './styles';

/** 设置页 tab 清单：听书设置 / 缓存管理，后续 tab 直接追加到此数组 */
const SETTINGS_TABS = [
  { key: 'listen', label: '听书设置' },
  { key: 'cache', label: '缓存管理' },
] as const;

/** 设置页 tab 标识：从清单推导，新增 tab 自动扩展 */
type SettingsTabKey = (typeof SETTINGS_TABS)[number]['key'];

/** 系统设置页：返回 + tab 栏 + 当前 tab 内容 */
function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [activeTab, setActiveTab] = useState<SettingsTabKey>('listen');

  return (
    <View style={styles.screen}>
      {/* 顶栏：左侧返回，中间标题，右侧对称占位保证标题居中 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          hitSlop={8}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="返回"
        >
          <Text style={styles.back}>返回</Text>
        </Pressable>
        <Text style={styles.title}>设置</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* tab 栏：横向排列，选中项主题绿加粗并显示底部指示条 */}
      <View style={styles.tabs}>
        {SETTINGS_TABS.map(tab => {
          const active = tab.key === activeTab;
          return (
            <Pressable
              key={tab.key}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setActiveTab(tab.key)}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 内容区：听书设置 / 缓存管理 */}
      <View style={styles.content}>
        {activeTab === 'listen' ? <ListenSettingsTab /> : null}
        {activeTab === 'cache' ? <CacheManagerTab /> : null}
      </View>
    </View>
  );
}

export default SettingsScreen;
