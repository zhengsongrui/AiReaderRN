/**
 * 听书设置 · 数值滑块行
 *
 * - 手势由原生滑块 `@callstack/slider`（React Native 0.87 对应 v6）处理，不会被外层 ScrollView 抢走触摸。
 * - 外观用库的 `thumb` / `track` 自绘：Material 3 默认拇指是主题色竖条、轨道 16dp 粗且带末端圆点，
 *   这里统一换成"细灰槽 + 主题绿进度 + 主题绿圆点"，与设置页其他控件风格一致。
 * - 取值范围固定 0~1；拖动中只更新展示草稿值，松手（onSlidingComplete）时才提交一次，避免频繁写库。
 */

import { createContext, useContext, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Slider, { type ThumbProps, type TrackProps } from '@callstack/slider';

import { styles } from '../styles';

/** 滑块行属性 */
type ValueSliderRowProps = {
  /** 行标签 */
  label: string;
  /** 当前值：0~1 */
  value: number;
  /** 步长，如 0.01 / 0.05 */
  step: number;
  /** 松手后提交新值 */
  onChange: (next: number) => void;
};

/** 把任意数值夹到 0~1，非法值按 0 处理 */
function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/** 按步长对齐并保留两位小数，消除原生滑块回调里的浮点误差 */
function snap(value: number, step: number): number {
  const clamped = clamp01(value);
  return Number((Math.round(clamped / step) * step).toFixed(2));
}

/** 轨道进度上下文：模块级自绘轨道靠它拿当前值，避免把组件定义在渲染函数里 */
const TrackProgressContext = createContext(0);

/**
 * 自绘拇指：16x16 主题绿圆点，替换 Material 3 的主题色竖条拇指。
 * 位置由原生滑块按当前值定位，这里不需要读任何 props。
 */
function SliderThumb(_: ThumbProps) {
  return <View style={styles.sliderKnob} />;
}

/**
 * 自绘轨道：细灰槽 + 按当前值铺满的主题绿进度。
 * 宽度由原生滑块拉伸到整条轨道，所以这里不写宽度。
 */
function SliderTrack(_: TrackProps) {
  const shown = useContext(TrackProgressContext);
  return (
    <View style={styles.sliderBar}>
      <View style={[styles.sliderFill, { width: `${shown * 100}%` }]} />
    </View>
  );
}

/** 数值滑块行：标签 + 当前值 + 原生滑块（自绘轨道与拇指） */
function ValueSliderRow({ label, value, step, onChange }: ValueSliderRowProps) {
  /** 拖动中的草稿值：松手前只影响展示，不写库 */
  const [draft, setDraft] = useState<number | null>(null);
  /** 草稿镜像：原生 onSlidingComplete 不带数值，需要用最后一次取值提交 */
  const draftRef = useRef<number | null>(null);
  const safeValue = clamp01(value);
  const shown = draft ?? safeValue;

  /** 拖动中：只更新草稿值 */
  const handleValueChange = (next: number) => {
    const snapped = snap(next, step);
    draftRef.current = snapped;
    setDraft(snapped);
  };

  /** 松手：确实取到值才提交一次，并清掉草稿 */
  const handleSlidingComplete = () => {
    const next = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    if (next !== null) {
      onChange(next);
    }
  };

  return (
    <View style={styles.sliderRow}>
      <View style={styles.sliderHeader}>
        <Text style={styles.sliderLabel}>{label}</Text>
        <Text style={styles.sliderValue}>{shown.toFixed(2)}</Text>
      </View>
      {/* 进度上下文只给自绘轨道消费；原生滑块负责手势、取值与几何定位 */}
      <TrackProgressContext.Provider value={shown}>
        {/* 原生滑块：value 仅用于初始定位与外部改动定位，拖动期间位置由原生控件自行维护 */}
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={1}
          step={step}
          value={safeValue}
          thumb={SliderThumb}
          track={SliderTrack}
          onValueChange={handleValueChange}
          onSlidingComplete={handleSlidingComplete}
          accessibilityLabel={label}
        />
      </TrackProgressContext.Provider>
    </View>
  );
}

export default ValueSliderRow;
