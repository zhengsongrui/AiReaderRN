/**
 * 阅读页 · 听书悬浮按钮组
 *
 * - 听书模式显示在右下角，悬在底部翻章栏上方，避免遮住翻章按钮。
 * - 上方「跟字」按钮切换视窗跟随开关（文案「跟字」，即视窗跟随播放字），下方暂停按钮暂停听书。
 * - 只负责展示与向上抛点击，跟字开关与暂停状态都由父组件控制。
 */

import { Pressable, Text, View } from 'react-native';

import type { ReaderListenButtonProps } from '../../types/listen.types';
import { styles } from './styles';

/** 翻章栏总高（不含安全区）：paddingTop 12 + 按钮 44 + paddingBottom 12 */
const FOOTER_HEIGHT = 68;
/** 悬浮按钮组与翻章栏之间的间距 */
const BUTTON_GAP = 12;

/** 悬浮按钮组：上方跟字开关 + 下方暂停按钮 */
function ReaderListenButton({
  bottomInset,
  following,
  onToggleFollow,
  onPress,
}: ReaderListenButtonProps) {
  return (
    <View
      style={[
        styles.group,
        { bottom: bottomInset + FOOTER_HEIGHT + BUTTON_GAP },
      ]}
    >
      {/* 跟字开关：开启为橙黄高亮 + 深色字，关闭为普通深色底 + 灰字 */}
      <Pressable
        style={[
          styles.button,
          styles.followButton,
          following ? styles.followActive : styles.followInactive,
        ]}
        onPress={onToggleFollow}
        accessibilityRole="button"
        accessibilityLabel={following ? '关闭视窗跟随' : '开启视窗跟随'}
      >
        <Text
          style={[
            styles.followText,
            following ? undefined : styles.followTextInactive,
          ]}
        >
          跟字
        </Text>
      </Pressable>

      {/* 暂停按钮：点击暂停听书并弹出听书设置底部栏 */}
      <Pressable
        style={[styles.button, styles.pauseButton]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="暂停听书"
      >
        <Text style={styles.icon}>⏸</Text>
      </Pressable>
    </View>
  );
}

export default ReaderListenButton;
