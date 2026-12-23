/**
 * 设置图标（使用设计提供的 settings.svg）
 *
 * - 通过 react-native-svg-transformer 把 svg 作为组件导入，尺寸与颜色由 props 控制。
 * - 只做展示，不含任何交互逻辑。
 */

import SettingsSvg from '../../assets/icons/settings.svg';

/** 设置图标属性 */
type SettingIconProps = {
  /** 图标边长（像素），默认 20 */
  size?: number;
  /** 图标颜色，默认与界面灰蓝文字一致 */
  color?: string;
};

function SettingIcon({ size = 20, color = '#4E5969' }: SettingIconProps) {
  // svg 内部 path 未写死 fill，透传 fill 到 Svg 根节点即可整体换色
  return <SettingsSvg width={size} height={size} fill={color} />;
}

export default SettingIcon;
