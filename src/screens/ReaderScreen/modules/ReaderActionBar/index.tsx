/**
 * 阅读页 · 底部操作栏
 *
 * - 整条栏贴住屏幕左、右、下三边（底部让出安全区），点正文后自下而上滑入。
 * - 主栏五个入口：目录 / 书签 / 设置 / 听书 / 更多，等分宽度并带图标。
 * - “听书”直接进入听书模式；“更多”在栏正上方无缝展开面板（音频下载 / 精校）：音频下载进入音频管理页，精校仍为示例按钮。
 * - 面板与主栏同底色，视为同一个模块：圆角只在模块最外层，中间仅一条发丝分割线。
 * - 只负责展示与向上抛点击，不持有抽屉、章节、书签或设置状态。
 */

import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, Text, View } from 'react-native';

import type { ReaderActionBarProps } from '../../types/readerActions.types';
import { styles } from './styles';

/** 更多面板入口：音频下载进入音频管理页，其余为示例按钮；label / icon 只负责展示 */
const MORE_ACTIONS = [
  { key: 'audioDownload', label: '音频下载', icon: '⬇' },
  { key: 'proofread', label: '精校', icon: '✨' },
] as const;

/** 滑入 / 滑出动画时长（毫秒） */
const SLIDE_DURATION = 180;

/** 底部操作栏：目录 / 书签 / 设置 / 更多 */
function ReaderActionBar({
  visible,
  bottomInset,
  onPressCatalog,
  bookmarked,
  onPressBookmark,
  onPressSettings,
  onPressListen,
  onPressAudioDownload,
}: ReaderActionBarProps) {
  /** 显隐进度：0 完全收起，1 完全展开，驱动位移与透明度 */
  const slide = useRef(new Animated.Value(0)).current;
  /** 更多面板是否展开 */
  const [moreOpen, setMoreOpen] = useState(false);

  // 显隐切换：整条栏自下而上滑入；收起时顺带关掉更多面板，避免下次展开残留
  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 1 : 0,
      duration: SLIDE_DURATION,
      useNativeDriver: true,
    }).start();
    if (!visible) {
      setMoreOpen(false);
    }
  }, [slide, visible]);

  /** 示例入口：功能未实现时给出明确提示 */
  const showComingSoon = (label: string) => {
    Alert.alert(`${label}开发中`, '该功能暂未开放');
  };

  return (
    <Animated.View
      // 收起时不拦截正文触摸；展开时容器不拦截，只有内部按钮响应
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.wrap,
        {
          opacity: slide,
          // 收起时下沉 24，形成从底部滑入的观感
          transform: [
            {
              translateY: slide.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
    >
      {/* 更多面板：紧贴主栏顶部展开，不留间距 */}
      {moreOpen ? (
        <View style={styles.more}>
          {MORE_ACTIONS.map(({ key, label, icon }, index) => (
            <Pressable
              key={key}
              style={[styles.moreItem, index > 0 && styles.itemDivider]}
              onPress={() => {
                if (key === 'audioDownload') {
                  // 先关面板再跳转：返回阅读页时不会残留展开状态
                  setMoreOpen(false);
                  onPressAudioDownload();
                  return;
                }
                showComingSoon(label);
              }}
              accessibilityRole="button"
              accessibilityLabel={label}
            >
              <Text style={styles.icon}>{icon}</Text>
              <Text style={styles.itemText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* 主栏：五等分；底部内边距让按钮避开手势条，背景色铺满安全区
          - 面板收起时由主栏提供模块顶部圆角
          - 面板展开时改用顶部发丝分割线，与面板同色连成一个模块 */}
      <View
        style={[
          styles.bar,
          !moreOpen && styles.barTopRounded,
          moreOpen && styles.barDivider,
          { paddingBottom: bottomInset },
        ]}
      >
        <Pressable
          style={styles.item}
          onPress={onPressCatalog}
          accessibilityRole="button"
          accessibilityLabel="打开目录"
        >
          <Text style={styles.icon}>☰</Text>
          <Text style={styles.itemText}>目录</Text>
        </Pressable>
        <Pressable
          style={[styles.item, styles.itemDivider]}
          onPress={onPressBookmark}
          accessibilityRole="button"
          accessibilityLabel={bookmarked ? '取消书签' : '添加书签'}
        >
          <Text style={styles.icon}>🔖</Text>
          <Text style={styles.itemText}>
            {bookmarked ? '取消书签' : '添加书签'}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.item, styles.itemDivider]}
          onPress={onPressSettings}
          accessibilityRole="button"
          accessibilityLabel="阅读设置"
        >
          <Text style={styles.icon}>Aa</Text>
          <Text style={styles.itemText}>设置</Text>
        </Pressable>
        <Pressable
          style={[styles.item, styles.itemDivider]}
          onPress={onPressListen}
          accessibilityRole="button"
          accessibilityLabel="听书"
        >
          <Text style={styles.icon}>🎧</Text>
          <Text style={styles.itemText}>听书</Text>
        </Pressable>
        <Pressable
          style={[styles.item, styles.itemDivider]}
          onPress={() => setMoreOpen(open => !open)}
          accessibilityRole="button"
          accessibilityLabel={moreOpen ? '收起更多' : '更多'}
        >
          <Text style={styles.icon}>⋯</Text>
          <Text style={styles.itemText}>{moreOpen ? '收起' : '更多'}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

export default ReaderActionBar;
