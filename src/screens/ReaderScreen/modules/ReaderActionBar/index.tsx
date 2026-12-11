/**
 * 阅读页 · 底部操作栏
 *
 * - 仅在点击正文后显示，当前版本只有“目录”一个入口，其余入口由后续版本追加。
 * - 绝对定位浮层：由父组件通过 bottomOffset 抬高到翻章栏上方，不挤压正文，避免内容重排。
 * - 只负责展示与向上抛“目录”点击，不持有抽屉或章节状态。
 */

import { Pressable, Text, View } from 'react-native';

import { styles } from './styles';

/** 底部操作栏属性 */
type Props = {
  /** 是否显示；隐藏时直接不渲染，避免透明层拦截正文点击 */
  visible: boolean;
  /** 浮层底部距屏幕底部的距离，用于避让翻章栏与底部安全区 */
  bottomOffset: number;
  /** 点击“目录”入口 */
  onPressCatalog: () => void;
};

/** 底部操作栏：当前只渲染第一个入口“目录” */
function ReaderActionBar({ visible, bottomOffset, onPressCatalog }: Props) {
  // 隐藏时不渲染：既没有透明层，也不需要额外处理 pointerEvents
  if (!visible) {
    return null;
  }

  return (
    // box-none：容器不拦截触摸，只有内部按钮响应，其余正文区域仍可点击
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: bottomOffset }]}
    >
      <View style={styles.bar}>
        <Pressable
          style={styles.item}
          onPress={onPressCatalog}
          accessibilityRole="button"
          accessibilityLabel="打开目录"
        >
          <Text style={styles.itemText}>目录</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default ReaderActionBar;
