/**
 * 阅读外观工具函数单元测试
 *
 * 覆盖：背景色与白色混合、半透明色罩、档位取整夹取、正文样式映射。
 */

import {
  stepValue,
  getReaderBackground,
  getReaderScrimColor,
  getReaderTextStyle,
} from '../src/services/reader/readerStyle';
import { DEFAULT_READER_SETTINGS } from '../src/services/reader/readerStyle.constants';

test('背景色按透明度与白色混合成实色', () => {
  // 默认米黄纸底：完全不透明
  expect(getReaderBackground(DEFAULT_READER_SETTINGS)).toBe(
    'rgb(245, 239, 224)',
  );
  // 50% 黑色混合到中灰
  expect(
    getReaderBackground({
      ...DEFAULT_READER_SETTINGS,
      backgroundColor: '#000000',
      backgroundOpacity: 0.5,
    }),
  ).toBe('rgb(128, 128, 128)');
  // 越界透明度夹取到 0-1
  expect(
    getReaderBackground({
      ...DEFAULT_READER_SETTINGS,
      backgroundColor: '#000000',
      backgroundOpacity: 2,
    }),
  ).toBe('rgb(0, 0, 0)');
});

test('半透明色罩返回带透明度的 rgba，透明度越低壁纸越清晰', () => {
  // 默认不透明：alpha 为 1
  expect(getReaderScrimColor(DEFAULT_READER_SETTINGS)).toBe(
    'rgba(245, 239, 224, 1)',
  );
  // 30% 不透明度：保留原始颜色通道，只降 alpha
  expect(
    getReaderScrimColor({
      ...DEFAULT_READER_SETTINGS,
      backgroundColor: '#000000',
      backgroundOpacity: 0.3,
    }),
  ).toBe('rgba(0, 0, 0, 0.3)');
  // 越界透明度夹取到 0-1
  expect(
    getReaderScrimColor({
      ...DEFAULT_READER_SETTINGS,
      backgroundColor: '#000000',
      backgroundOpacity: -1,
    }),
  ).toBe('rgba(0, 0, 0, 0)');
});

test('stepValue 按步长取整并夹取边界', () => {
  // 0.1 步长下浮点误差要被消除
  expect(stepValue(0.30000000000000004 + 0.1, 0.1, 0.3, 1)).toBe(0.4);
  // 超出上限停在上限，低于下限停在下限
  expect(stepValue(99, 2, 16, 48)).toBe(48);
  expect(stepValue(-5, 4, 0, 32)).toBe(0);
});

test('正文样式按设置生成', () => {
  expect(getReaderTextStyle(DEFAULT_READER_SETTINGS)).toEqual({
    fontSize: 18,
    lineHeight: 32,
    color: '#1D2129',
    fontWeight: 'normal',
    marginBottom: 16,
  });
});

test('字体粗细档位映射为字重', () => {
  // 仅保留常规 / 加粗两档：加粗映射为 bold
  expect(
    getReaderTextStyle({
      ...DEFAULT_READER_SETTINGS,
      fontWeight: 'bold',
    }).fontWeight,
  ).toBe('bold');
});
