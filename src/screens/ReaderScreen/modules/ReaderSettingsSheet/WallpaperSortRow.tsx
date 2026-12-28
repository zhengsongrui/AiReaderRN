/**
 * 阅读设置弹窗 · 壁纸排序行
 *
 * - 只展示已启用壁纸：28×28 方块（与背景色块同尺寸），横向排列，末尾是跳设置页的齿轮按钮。
 * - 拖拽排序：横向拖动方块，跨过一个槽位即交换位置；松手把新的 id 顺序交给父级落库。
 * - 手势用 PanResponder：只有明显横向滑动才接管，避免与页面其它手势冲突；
 *   方块超出可用宽度时可横向滚动，拖拽期间禁用滚动避免手势被抢占。
 * - 启用 / 删除只在设置页壁纸管理里做，本行不提供点击切换。
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
  type PanResponderInstance,
} from 'react-native';

import SettingIcon from '../../../../components/SettingIcon';
import { getWallpaperUri } from '../../../../services/reader/wallpaper/wallpaperPaths';
import type { WallpaperItem } from '../../../../types/wallpaper.types';
import { styles } from './styles';
import {
  WALLPAPER_SQUARE_GAP,
  WALLPAPER_SQUARE_SIZE,
} from './wallpaperSort.constants';

/** 每个槽位的步长：方块边长 + 间距，拖拽位移按它换算跨过几个槽位 */
const SLOT_STEP = WALLPAPER_SQUARE_SIZE + WALLPAPER_SQUARE_GAP;

/** 横向滑动多少像素才接管手势：过小会误触，过大则拖拽迟滞 */
const DRAG_THRESHOLD = 4;

/** 壁纸排序行属性 */
type WallpaperSortRowProps = {
  /** 已启用壁纸：按阅读页展示顺序 */
  wallpapers: WallpaperItem[];
  /** 松手后回调新的已启用壁纸 id 顺序 */
  onReorder: (orderedEnabledIds: number[]) => void;
  /** 点击末尾齿轮：前往设置页壁纸管理 */
  onOpenSettings: () => void;
};

/** 拖拽中的手势信息 */
type DragState = {
  /** 被拖动壁纸的 id */
  id: number;
  /** 按下时所在槽位下标 */
  startIndex: number;
  /** 当前所在槽位下标 */
  currentIndex: number;
};

/** 壁纸排序行：已启用壁纸缩略图 + 拖拽排序 + 设置页入口 */
function WallpaperSortRow({
  wallpapers,
  onReorder,
  onOpenSettings,
}: WallpaperSortRowProps) {
  // 本地展示顺序：拖拽期间即时重排，松手后由 props 再次同步
  const [order, setOrder] = useState<WallpaperItem[]>(wallpapers);
  // 当前拖拽中的壁纸 id：非空时禁用横向滚动并给方块加浮起样式
  const [draggingId, setDraggingId] = useState<number | null>(null);

  /** 最新顺序：手势回调不依赖渲染闭包，始终读它 */
  const orderRef = useRef<WallpaperItem[]>(wallpapers);
  /** 拖拽状态：null 表示当前未拖拽 */
  const dragRef = useRef<DragState | null>(null);
  /** 最新 onReorder：避免做成 responder 闭包后拿到旧回调 */
  const onReorderRef = useRef(onReorder);
  /** 被拖动方块的位移：让方块跟手移动 */
  const dragX = useRef(new Animated.Value(0)).current;
  /** 按 id 缓存的 PanResponder：拖拽中重排不会重建手势处理器 */
  const responders = useMemo(() => new Map<number, PanResponderInstance>(), []);

  // 渲染阶段同步最新回调：手势回调通过 ref 读取，无需重建 responder
  onReorderRef.current = onReorder;

  // props 变化时同步本地顺序；拖拽进行中不覆盖，避免外部刷新打断手势
  useEffect(() => {
    if (dragRef.current) {
      return;
    }
    orderRef.current = wallpapers;
    setOrder(wallpapers);
  }, [wallpapers]);

  /** 开始拖拽：记录起始槽位并清空位移 */
  const beginDrag = (id: number) => {
    const index = orderRef.current.findIndex(item => item.id === id);
    if (index < 0) {
      return;
    }
    dragRef.current = { id, startIndex: index, currentIndex: index };
    dragX.setValue(0);
    setDraggingId(id);
  };

  /** 拖拽移动：按步长换算目标槽位，跨槽即重排并让方块继续跟手 */
  const moveDrag = (dx: number) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const current = orderRef.current;
    const target = Math.min(
      current.length - 1,
      Math.max(0, drag.startIndex + Math.round(dx / SLOT_STEP)),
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
    // 方块已落在 target 槽位：手指位移减去槽位自身位移，才是额外的跟手位移
    dragX.setValue(dx - (target - drag.startIndex) * SLOT_STEP);
  };

  /** 结束拖拽：清理状态；有位置变化且为正常松手时回传新顺序 */
  const endDrag = (commit: boolean) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraggingId(null);
    dragX.setValue(0);
    if (!drag) {
      return;
    }
    if (commit && drag.currentIndex !== drag.startIndex) {
      onReorderRef.current(orderRef.current.map(item => item.id));
    }
  };

  /** 取某个壁纸方块的手势处理器：首次使用时创建，之后复用 */
  const getResponder = (id: number): PanResponderInstance => {
    const cached = responders.get(id);
    if (cached) {
      return cached;
    }
    const responder = PanResponder.create({
      // 按下不接管：保留横向滚动与末尾齿轮点击
      onStartShouldSetPanResponder: () => false,
      // 明显横向滑动才接管拖拽
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > DRAG_THRESHOLD &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),
      // 拖拽中不让滚动容器抢走手势
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => beginDrag(id),
      onPanResponderMove: (_event, gesture) => moveDrag(gesture.dx),
      onPanResponderRelease: () => endDrag(true),
      onPanResponderTerminate: () => endDrag(false),
    });
    responders.set(id, responder);
    return responder;
  };

  return (
    <View style={styles.row}>
      <Text style={styles.label}>壁纸</Text>
      <View style={styles.wallpaperRow}>
        {order.length === 0 ? (
          // 没有已启用壁纸：提示去设置页勾选启用
          <Text style={styles.wallpaperEmpty}>未启用</Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // 拖拽期间禁用滚动，避免横向滑动被容器抢走
            scrollEnabled={draggingId === null}
            style={styles.wallpaperScroll}
            contentContainerStyle={styles.wallpaperScrollContent}
          >
            {order.map(item => {
              const dragging = item.id === draggingId;
              return (
                <Animated.View
                  key={item.id}
                  style={[
                    styles.wallpaperSquare,
                    dragging && styles.wallpaperSquareDragging,
                    dragging
                      ? { transform: [{ translateX: dragX }, { scale: 1.08 }] }
                      : null,
                  ]}
                  accessibilityLabel="壁纸缩略图"
                  {...getResponder(item.id).panHandlers}
                >
                  <Image
                    source={{ uri: getWallpaperUri(item.fileName) }}
                    style={styles.wallpaperThumb}
                    resizeMode="cover"
                    // Android 按目标尺寸解码，避免原图尺寸解码占内存
                    resizeMethod="resize"
                  />
                </Animated.View>
              );
            })}
          </ScrollView>
        )}
        {/* 末尾设置按钮：前往设置页壁纸管理 */}
        <Pressable
          hitSlop={8}
          onPress={onOpenSettings}
          style={styles.wallpaperSettingsButton}
          accessibilityRole="button"
          accessibilityLabel="前往壁纸管理"
        >
          <SettingIcon size={18} color="#4E5969" />
        </Pressable>
      </View>
    </View>
  );
}

export default WallpaperSortRow;
