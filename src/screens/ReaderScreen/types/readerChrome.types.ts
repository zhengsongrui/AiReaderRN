/**
 * 阅读页外壳组件类型
 *
 * - 顶栏、翻章栏与解析空态的展示属性。
 * - 这些组件共同负责阅读页的框架展示与章节切换。
 */

import type { BookParseStatus } from '../../../types/parse.types';

/** 顶栏属性 */
export type ReaderHeaderProps = {
  /** 书名 */
  title: string;
  /** 点击返回 */
  onBack: () => void;
  /** 点击设置：跳转系统设置页 */
  onSettings: () => void;
  /** 目录是否仍在建立 */
  building: boolean;
  /** 建立进度（0-100），仅 building 时有意义 */
  percent: number;
  /** 顶部安全区高度 */
  topInset: number;
};

/** 翻章栏属性 */
export type ReaderFooterProps = {
  /** 章节计数文本，如 "3/120"；空串表示不显示 */
  counter: string;
  /** 是否存在上一章 */
  hasPrev: boolean;
  /** 是否存在下一章 */
  hasNext: boolean;
  /** 点击上一章 */
  onPrev: () => void;
  /** 点击下一章 */
  onNext: () => void;
  /** 底部安全区高度 */
  bottomInset: number;
};

/** 空态属性 */
export type ReaderHintProps = {
  /** 当前解析状态 */
  status: BookParseStatus;
  /** 建立进度（0-100），仅解析中时有意义 */
  percent: number;
  /** 点击重试解析 */
  onRetry: () => void;
};
