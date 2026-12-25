/**
 * 音频管理页类型
 *
 * - 只放页面内部使用的属性类型：操作集合与章节行属性。
 * - 音频数据实体（记录、队列项、句子视图）在 types/audio.types.ts，页面不重复定义。
 */

import type { AudioSentenceView } from '../../../types/audio.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';

/** 页面操作集合：由 useAudioManager 提供，组件只调用不关心实现 */
export type AudioManagerActions = {
  /** 展开 / 收起章节句子列表 */
  toggleExpand: (chapter: ParsedChapterSpan) => void;
  /** 勾选 / 取消整章（批量模式） */
  toggleChapterSelect: (chapter: ParsedChapterSpan) => void;
  /** 勾选 / 取消单句（批量模式） */
  toggleSentenceSelect: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 全选 / 取消全选章节（批量模式） */
  toggleSelectAll: () => void;
  /** 下载本章（跳过已下载句） */
  downloadChapter: (chapter: ParsedChapterSpan) => void;
  /** 删除本章已下载音频（二次确认） */
  deleteChapter: (chapter: ParsedChapterSpan) => void;
  /** 下载单句 */
  downloadSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 重新生成单句：用当前下载引擎覆盖已有文件 */
  regenerateSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 删除单句已下载音频（二次确认） */
  deleteSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 试听单句（再次点击同一句停止） */
  previewSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 重试单句失败项 */
  retrySentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 继续单句暂停项 */
  resumeSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 取消单句排队 / 下载中任务 */
  cancelSentence: (chapter: ParsedChapterSpan, sentenceIndex: number) => void;
  /** 下载所选（批量模式） */
  downloadSelected: () => void;
  /** 删除所选（批量模式，二次确认） */
  deleteSelected: () => void;
  /** 全部暂停：排队项转已暂停，在途请求取消 */
  pauseAll: () => void;
  /** 全部继续：已暂停项重新排队 */
  resumeAll: () => void;
  /** 终止下载：清空队列（已下载文件保留） */
  abortAll: () => void;
};

/** 章节行属性 */
export type AudioChapterItemProps = {
  /** 章节索引信息（标题 + 起点） */
  chapter: ParsedChapterSpan;
  /** 本章已下载句数 */
  downloaded: number;
  /** 本章总句数；null 表示尚未算出 */
  total: number | null;
  /** 是否展开句子列表 */
  expanded: boolean;
  /** 展开时的章节排版；null 表示加载中 */
  layout: ParagraphLayout[] | null;
  /** 批量选择模式：显示勾选框，隐藏单句操作按钮 */
  batchMode: boolean;
  /** 章节是否被勾选（勾选 = 整章） */
  chapterSelected: boolean;
  /** 判断某句是否被勾选（章节整章勾选时也返回 true） */
  isSentenceSelected: (chapterStart: number, sentenceIndex: number) => boolean;
  /** 取某句的展示状态（已下载 / 队列状态） */
  getSentenceView: (chapterStart: number, sentenceIndex: number) => AudioSentenceView;
  /** 正在试听的句子键（章起点_句序号）；null 表示没有在试听 */
  previewingKey: string | null;
  /** 章节行渲染后请求计算本章总句数（按需，页面内串行） */
  onNeedTotal: (chapter: ParsedChapterSpan) => void;
  /** 页面操作集合 */
  actions: AudioManagerActions;
};
