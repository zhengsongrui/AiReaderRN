/**
 * 阅读页 · 底部操作栏
 *
 * - 整条栏贴住屏幕左、右、下三边（底部让出安全区），点正文后自下而上滑入，拖动正文时由页面收起。
 * - 固定两行入口：上行「听书 / 音频下载」，下行「目录 / 书签 / 阅读设置」，同行内等分宽度。
 * - 「听书」直接进入听书模式；「音频下载」进入音频管理页；书签入口按当前视窗中线段落的收藏状态切换文案。
 * - 只负责展示与向上抛点击，不持有抽屉、章节、书签或设置状态。
 */

import { Animated, Pressable, Text, View } from 'react-native';

import { useSlideVisibility } from '../../hooks/useSlideVisibility';
import type { ReaderActionBarProps } from '../../types/readerActions.types';
import { styles } from './styles';

/** 单个入口属性 */
type ActionItemProps = {
  /** 图标字形 */
  icon: string;
  /** 入口文案 */
  label: string;
  /** 无障碍朗读文案：无特殊说明时与文案一致 */
  accessibilityLabel: string;
  /** 点击回调，语义由父级传入 */
  onPress: () => void;
  /** 是否在左侧显示竖分割线（同行非首项） */
  divider?: boolean;
};

/** 单个入口：图标在上、文案在下，可加左侧发丝竖分割线 */
function ActionItem({
  icon,
  label,
  accessibilityLabel,
  onPress,
  divider,
}: ActionItemProps) {
  return (
    <Pressable
      style={[styles.item, divider && styles.itemDivider]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.itemText}>{label}</Text>
    </Pressable>
  );
}

/** 底部操作栏：上行听书 / 音频下载，下行目录 / 书签 / 阅读设置 */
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
  const slide = useSlideVisibility(visible);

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
      {/* 主栏：上行两等分、下行三等分；底部内边距让按钮避开手势条，背景色铺满安全区 */}
      <View style={[styles.bar, { paddingBottom: bottomInset }]}>
        <View style={styles.row}>
          <ActionItem
            icon="🎧"
            label="听书"
            accessibilityLabel="听书"
            onPress={onPressListen}
          />
          <ActionItem
            icon="⬇"
            label="音频下载"
            accessibilityLabel="音频下载"
            onPress={onPressAudioDownload}
            divider
          />
        </View>

        {/* 下行与上行之间用一条发丝分割线区分 */}
        <View style={[styles.row, styles.rowDivider]}>
          <ActionItem
            icon="☰"
            label="目录"
            accessibilityLabel="打开目录"
            onPress={onPressCatalog}
          />
          <ActionItem
            icon="🔖"
            label={bookmarked ? '取消书签' : '添加书签'}
            accessibilityLabel={bookmarked ? '取消书签' : '添加书签'}
            onPress={onPressBookmark}
            divider
          />
          <ActionItem
            icon="Aa"
            label="阅读设置"
            accessibilityLabel="阅读设置"
            onPress={onPressSettings}
            divider
          />
        </View>
      </View>
    </Animated.View>
  );
}

export default ReaderActionBar;
