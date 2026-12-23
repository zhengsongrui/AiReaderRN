/**
 * Jest · SVG 模块桩
 *
 * 测试环境不跑 SVG 转换，导入 .svg 统一返回空 View 占位，
 * 避免组件测试因 svg 模块解析失败。
 */

const React = require('react');
const { View } = require('react-native');

function SvgMock(props) {
  return React.createElement(View, props);
}

module.exports = SvgMock;
