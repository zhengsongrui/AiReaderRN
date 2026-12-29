/**
 * 设置页 · 壁纸网格拖动排序
 *
 * - 长按方块进入「拖动准备态」：此时禁用外层 ScrollView 滚动，避免纵向滚动抢走手势。
 * - 首个移动事件由网格容器的单个 PanResponder 接管（此时方块 Pressable 会正常让出 responder）。
 * - 位移按「列步长 / 行步长」换算目标格，即时重排本地顺序；松手且位置变化时回调新顺序。
 * - 拖拽期间不覆盖本地顺序，避免外部快照刷新打断手势。
 */

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  type PanResponderInstance,
} from 'react-native';

import type { WallpaperItem } from '../../../../types/wallpaper.types';

/** 网格拖动排序参数 */
export type WallpaperGridSortOptions = {
  /** 壁纸列表：按排序值升序 */
  items: WallpaperItem[];
  /** 每行格数：纵向位移换算行数用 */
  columns: number;
  /** 单元格步长：方块边长 + 间距 */
  step: number;
  /** 松手后回调新的完整壁纸 id 顺序 */
  onReorder: (orderedIds: number[]) => void;
};

/** 拖拽中的手势信息 */
type DragState = {
  /** 被拖动壁纸的 id */
  id: number;
  /** 按下时所在格下标 */
  startIndex: number;
  /** 当前所在格下标 */
  currentIndex: number;
};

export function useWallpaperGridSort({
  items,
  columns,
  step,
  onReorder,
}: WallpaperGridSortOptions) {
  // 本地展示顺序：拖拽期间即时重排，松手后由 props 再次同步
  const [order, setOrder] = useState(items);
  // 当前拖拽中的壁纸 id
  const [draggingId, setDraggingId] = useState<number | null>(null);
  // 长按准备中的壁纸 id：非空时禁用外层滚动，避免纵向滚动抢手势
  const [armedId, setArmedId] = useState<number | null>(null);

  /** 最新顺序：手势回调不依赖渲染闭包，始终读它 */
  const orderRef = useRef(items);
  /** 最新 onReorder：避免 responder 闭包拿到旧回调 */
  const onReorderRef = useRef(onReorder);
  /** 拖拽状态：null 表示当前未拖拽 */
  const dragRef = useRef<DragState | null>(null);
  /** 当前按下的方块 id：确认长按与拖动是同一个方块 */
  const pressedIdRef = useRef<number | null>(null);
  /** 长按准备中的方块 id */
  const armedIdRef = useRef<number | null>(null);
  /** 按压是否已交给拖拽：交给后松手不再清掉准备态，改由 endDrag 收尾 */
  const transferringRef = useRef(false);
  /** 被拖动方块的跟手位移 */
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  /** 列数与步长：尺寸变化后手势里仍能拿到最新值 */
  const columnsRef = useRef(columns);
  const stepRef = useRef(step);

  // 渲染阶段同步最新回调与尺寸：手势回调通过 ref 读取，无需重建 responder
  onReorderRef.current = onReorder;
  columnsRef.current = columns;
  stepRef.current = step;

  // props 变化时同步本地顺序；拖拽进行中不覆盖，避免外部刷新打断手势
  useEffect(() => {
    if (dragRef.current) {
      return;
    }
    orderRef.current = items;
    setOrder(items);
  }, [items]);

  /** 按下方块：重置上一轮的准备态并记录按下方块 */
  const pressIn = (id: number) => {
    pressedIdRef.current = id;
    armedIdRef.current = null;
    transferringRef.current = false;
    setArmedId(null);
  };

  /** 长按方块：进入拖动准备态并禁用外层滚动 */
  const armDrag = (id: number) => {
    armedIdRef.current = id;
    setArmedId(id);
  };

  /** 松手 / 取消按压：按压没交给拖拽时回收准备态 */
  const pressOut = () => {
    pressedIdRef.current = null;
    if (transferringRef.current) {
      return;
    }
    armedIdRef.current = null;
    setArmedId(null);
  };

  /** 拖拽开始：记录起始格并清空位移 */
  const beginDrag = (id: number) => {
    const startIndex = orderRef.current.findIndex(item => item.id === id);
    if (startIndex < 0) {
      return;
    }
    dragRef.current = { id, startIndex, currentIndex: startIndex };
    dragOffset.setValue({ x: 0, y: 0 });
    setDraggingId(id);
  };

  /** 拖拽移动：按行列步长换算目标格，跨格即重排并让方块继续跟手 */
  const moveDrag = (dx: number, dy: number) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const slotStep = stepRef.current;
    const colDelta = Math.round(dx / slotStep);
    const rowDelta = Math.round(dy / slotStep);
    const current = orderRef.current;
    const target = Math.min(
      current.length - 1,
      Math.max(0, drag.startIndex + rowDelta * columnsRef.current + colDelta),
    );
    if (target !== drag.currentIndex) {
      const from = current.findIndex(item => item.id === drag.id);
      if (from >= 0 && from !== target) {
        const next = [...current];
        const [moved] = next.splice(from, 1);
        next.splice(target, 0, moved);
        orderRef.current = next;
        setOrder(next);
      }
      drag.currentIndex = target;
    }
    // 方块已落在目标格：手指位移减去格子自身位移，才是额外的跟手位移
    dragOffset.setValue({
      x: dx - colDelta * slotStep,
      y: dy - rowDelta * slotStep,
    });
  };

  /** 结束拖拽：清理状态；位置变化且正常松手时回传新顺序 */
  const endDrag = (commit: boolean) => {
    const drag = dragRef.current;
    dragRef.current = null;
    transferringRef.current = false;
    armedIdRef.current = null;
    pressedIdRef.current = null;
    setArmedId(null);
    setDraggingId(null);
    dragOffset.setValue({ x: 0, y: 0 });
    if (!drag || !commit || drag.currentIndex === drag.startIndex) {
      return;
    }
    onReorderRef.current(orderRef.current.map(item => item.id));
  };

  /** 网格手势：按下不接管，长按后首次移动才接管，避免与点击 / 滚动冲突 */
  const responderRef = useRef<PanResponderInstance | null>(null);
  if (!responderRef.current) {
    responderRef.current = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // 仅当已长按进入准备态、且按下的正是该方块时才接管
      onMoveShouldSetPanResponder: () => {
        const armed = armedIdRef.current;
        if (armed == null || pressedIdRef.current !== armed) {
          return false;
        }
        transferringRef.current = true;
        return true;
      },
      // 拖拽中不让外层滚动容器抢走手势
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const id = armedIdRef.current;
        if (id != null) {
          beginDrag(id);
        }
      },
      onPanResponderMove: (_event, gesture) => moveDrag(gesture.dx, gesture.dy),
      onPanResponderRelease: () => endDrag(true),
      onPanResponderTerminate: () => endDrag(false),
    });
  }

  return {
    /** 当前展示顺序：拖拽期间即时重排 */
    order,
    /** 正在拖动的壁纸 id：null 表示没有拖拽 */
    draggingId,
    /** 被拖动方块的跟手位移 */
    dragOffset,
    /** 挂在网格容器上的手势处理器 */
    panHandlers: responderRef.current.panHandlers,
    /** 外层 ScrollView 是否可滚动：长按准备与拖拽期间禁用 */
    scrollEnabled: armedId === null,
    /** 方块按下：交给 WallpaperTile 的 onPressIn */
    pressIn,
    /** 方块松手：交给 WallpaperTile 的 onPressOut */
    pressOut,
    /** 方块长按：交给 WallpaperTile 的 onLongPress */
    armDrag,
  };
}
