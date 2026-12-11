/**
 * TXT 文件选择
 *
 * 只封装系统选择器与取消判断，不做文件复制。
 */

import type { DocumentPickerResponse } from '@react-native-documents/picker';
import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';

/** 打开选择器；用户取消时返回 null */
export async function pickTxtFile(): Promise<DocumentPickerResponse | null> {
  try {
    return (await pick({ type: [types.plainText] }))[0];
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      error.code === errorCodes.OPERATION_CANCELED
    ) {
      return null;
    }
    throw new Error('导入失败，请稍后重试');
  }
}
