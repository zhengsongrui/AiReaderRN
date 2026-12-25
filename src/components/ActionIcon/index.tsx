/**
 * 动作图标（音频管理页使用）
 *
 * - 对外只暴露 6 个包装组件，调用方不直接 import svg，改名或换图标只改这里。
 * - 图标资源已去掉写死的 fill 与宽高，透传 width / height / fill 即可控制尺寸与颜色。
 */

import DeleteSvg from '../../assets/icons/delete.svg';
import DownloadSvg from '../../assets/icons/download.svg';
import ExpandSvg from '../../assets/icons/expand.svg';
import PauseSvg from '../../assets/icons/pause.svg';
import PlaySvg from '../../assets/icons/play.svg';
import ReloadSvg from '../../assets/icons/reload.svg';

/** 图标公共属性 */
type ActionIconProps = {
  /** 图标边长（像素），默认 16 */
  size?: number;
  /** 图标颜色，默认与界面次要文字一致 */
  color?: string;
};

/** 默认颜色：与设置图标同一档灰蓝 */
const ICON_DEFAULT_COLOR = '#5A6470';

/** 播放（试听 / 全部继续） */
export function PlayIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <PlaySvg width={size} height={size} fill={color} />;
}

/** 暂停（全部暂停 / 停止试听） */
export function PauseIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <PauseSvg width={size} height={size} fill={color} />;
}

/** 下载（未下载句 / 下载本章） */
export function DownloadIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <DownloadSvg width={size} height={size} fill={color} />;
}

/** 删除（删除句 / 删除本章 / 删除所选） */
export function DeleteIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <DeleteSvg width={size} height={size} fill={color} />;
}

/** 展开箭头（展开状态由调用方旋转 180 度） */
export function ExpandIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <ExpandSvg width={size} height={size} fill={color} />;
}

/** 重新生成（重载） */
export function ReloadIcon({
  size = 16,
  color = ICON_DEFAULT_COLOR,
}: ActionIconProps) {
  return <ReloadSvg width={size} height={size} fill={color} />;
}
