/**
 * 阅读页样式
 *
 * 只放阅读页自身的版式，避免与书架页样式互相影响。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E6EB',
  },
  back: {
    width: 44,
    fontSize: 15,
    color: '#4E5969',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1D2129',
    textAlign: 'center',
  },
  counter: {
    width: 44,
    fontSize: 13,
    color: '#86909C',
    textAlign: 'right',
  },
  progressTrack: {
    height: 2,
    backgroundColor: '#E5E6EB',
  },
  progressFill: {
    height: 2,
    backgroundColor: '#4E5969',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  chapterTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1D2129',
    marginBottom: 12,
  },
  loading: {
    marginTop: 24,
  },
  hintArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  hint: {
    fontSize: 15,
    color: '#86909C',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 15,
    color: '#1D2129',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  navButton: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonDisabled: {
    opacity: 0.45,
  },
  navText: {
    fontSize: 15,
    color: '#1D2129',
  },
});
