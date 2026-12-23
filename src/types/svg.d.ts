/**
 * SVG 模块声明
 *
 * metro 已配置 react-native-svg-transformer，导入 .svg 得到可直接渲染的组件，
 * 属性与 react-native-svg 的 SvgProps 一致（width / height / fill 等）。
 */

declare module '*.svg' {
  import type { FC } from 'react';
  import type { SvgProps } from 'react-native-svg';

  const content: FC<SvgProps>;
  export default content;
}
