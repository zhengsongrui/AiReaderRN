/**
 * 显隐滑动进度 Hook
 *
 * - 输入可见状态，输出 0（隐藏）到 1（显示）的 Animated.Value，供调用方按栏高插值 translateY。
 * - 使用原生驱动，动画在原生侧执行，显隐切换不会额外触发正文列表重渲。
 */

import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

/** 滑动动画时长（毫秒），与底部操作栏保持一致的观感 */
const SLIDE_DURATION = 180;

/**
 * 显隐滑动进度 Hook
 *
 * @param visible 是否显示：true 过渡到 1，false 过渡到 0
 * @param onHidden 可选：仅在“显示 → 隐藏”的滑出动画正常结束后触发，供延迟卸载的场景使用
 * @returns 0 到 1 的 Animated.Value，首帧直接取初始可见状态，不额外播放动画
 */
export function useSlideVisibility(
  visible: boolean,
  onHidden?: () => void,
): Animated.Value {
  /** 当前滑动进度：初始值与首帧可见状态一致，避免进入页面时闪动 */
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  /** 滑出结束回调：用 ref 保存，避免调用方每次渲染传入新函数导致动画重启 */
  const onHiddenRef = useRef(onHidden);
  onHiddenRef.current = onHidden;
  /** 上一次目标可见状态：只有从显示变为隐藏后的滑出结束才通知 */
  const wasVisibleRef = useRef(visible);

  // 可见状态变化时平滑过渡到目标进度
  useEffect(() => {
    const wasVisible = wasVisibleRef.current;
    wasVisibleRef.current = visible;
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: SLIDE_DURATION,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      // 动画被中途打断（finished 为 false）不触发卸载
      if (finished && wasVisible && !visible) {
        onHiddenRef.current?.();
      }
    });
    // 组件卸载或状态快速切换时停止未完成动画，避免旧回调误触发
    return () => animation.stop();
  }, [progress, visible]);

  return progress;
}
