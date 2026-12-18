/**
 * 听书视窗跟随 Hook
 *
 * - 跟字开关默认开启，只存在本次页面内存（不落库）。
 * - 跨章：播放器进入其他章时切换当前显示章，由页面回调重置定位与进度状态。
 * - 同章：播放段变化时按顶部栏偏移把该段滚到段顶（与书签定位同源），
 *   同一段内仅移动高亮、不重复滚动；跟随滚动期间加锁，视窗回调不写进度。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { findParagraphBySentence } from '../../../services/reader/readingAnchor';
import type {
  ListenViewFollow,
  ListenViewFollowInput,
} from '../types/listenFollow.types';

/** 跟随滚动锁的自动解锁时间（毫秒） */
const FOLLOW_LOCK_DELAY = 400;

/** 听书视窗跟随 Hook */
export function useListenViewFollow({
  listening,
  playingChapterStart,
  playingSentence,
  speakingSentence,
  chapters,
  chapterIndex,
  paragraphs,
  loading,
  scrollToParagraph,
  onSwitchChapter,
}: ListenViewFollowInput): ListenViewFollow {
  /** 听书视窗是否跟随播放句：默认开启 */
  const [followView, setFollowView] = useState(true);
  /** 是否处于自动跟随滚动中：视窗回调据此不写进度 */
  const followingRef = useRef(false);
  /** 跟随滚动锁的解锁定时器 */
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 最新播放句：跨章 effect 只在换章时触发，避免每句都重新查找章节 */
  const playingSentenceRef = useRef(playingSentence);
  playingSentenceRef.current = playingSentence;
  /** 上次已完成定位的「播放章 + 段落下标」：同段不重复滚动 */
  const lastPositionedRef = useRef<{
    chapterStart: number;
    paragraphIndex: number;
  } | null>(null);

  /** 切换跟字开关 */
  const toggleFollow = useCallback(() => {
    setFollowView(value => !value);
  }, []);

  /** 解除跟随滚动锁并清掉解锁定时器 */
  const releaseFollowLock = useCallback(() => {
    followingRef.current = false;
    if (lockTimerRef.current) {
      clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  }, []);

  /** 加锁标记正在自动跟随滚动，并在延迟后统一解锁（复用 releaseFollowLock 清理） */
  const lockFollowScroll = useCallback(() => {
    // 先清掉可能残留的旧锁与定时器，再重新加锁
    releaseFollowLock();
    followingRef.current = true;
    lockTimerRef.current = setTimeout(releaseFollowLock, FOLLOW_LOCK_DELAY);
  }, [releaseFollowLock]);

  /** 是否处于自动跟随滚动中 */
  const isFollowingScroll = useCallback(() => followingRef.current, []);

  /**
   * 跨章跟随：播放器进入其他章时，跟随开启则切换当前显示章。
   *
   * - 目标章尚未出现在目录（解析中）时先忽略，待目录更新后重试；
   * - 切章后正文异步加载，加载完成由下方同章跟随 effect 定位到播放段；
   * - 自动切章的状态重置由页面回调统一完成，避免旧章定位把新章滚乱。
   */
  useEffect(() => {
    if (!listening || !followView || playingChapterStart === null) {
      return;
    }
    const targetIndex = chapters.findIndex(
      item => item.start === playingChapterStart,
    );
    if (targetIndex < 0 || targetIndex === chapterIndex) {
      return;
    }

    // 自动切章不算用户主动翻章：先清理跟随滚动锁
    releaseFollowLock();
    onSwitchChapter(targetIndex, playingSentenceRef.current ?? 0);
  }, [
    chapterIndex,
    chapters,
    followView,
    listening,
    onSwitchChapter,
    playingChapterStart,
    releaseFollowLock,
  ]);

  /**
   * 段落跟随定位：播放段变化时统一按顶部栏偏移滚到段顶。
   *
   * - 与书签定位共用 scrollToParagraph 的 viewOffset，保证目标段落在顶栏下方；
   * - 同一段内逐句播放不重复滚动；定位失败不记录，等列表/段落就绪后重试；
   * - 跟随滚动期间加锁，视窗回调不写阅读进度。
   */
  useEffect(() => {
    if (!listening || !followView) {
      return;
    }
    if (
      speakingSentence === null ||
      playingChapterStart === null ||
      loading ||
      paragraphs.length === 0
    ) {
      return;
    }

    const paragraphIndex = findParagraphBySentence(
      paragraphs,
      speakingSentence,
    );
    if (paragraphIndex < 0) {
      return;
    }
    const last = lastPositionedRef.current;
    if (
      last &&
      last.chapterStart === playingChapterStart &&
      last.paragraphIndex === paragraphIndex
    ) {
      return;
    }
    if (!scrollToParagraph(paragraphIndex, true)) {
      return;
    }

    lastPositionedRef.current = {
      chapterStart: playingChapterStart,
      paragraphIndex,
    };
    // 标记跟随滚动进行中（阻止写进度），FOLLOW_LOCK_DELAY 后自动解锁
    lockFollowScroll();
  }, [
    followView,
    listening,
    loading,
    lockFollowScroll,
    paragraphs,
    playingChapterStart,
    scrollToParagraph,
    speakingSentence,
  ]);

  // 离开听书或关闭跟随时清掉跟随锁、定时器与定位记录
  useEffect(() => {
    if (listening && followView) {
      return;
    }
    lastPositionedRef.current = null;
    releaseFollowLock();
  }, [followView, listening, releaseFollowLock]);

  // 卸载时清理解锁定时器
  useEffect(() => releaseFollowLock, [releaseFollowLock]);

  return { followView, toggleFollow, isFollowingScroll, releaseFollowLock };
}
