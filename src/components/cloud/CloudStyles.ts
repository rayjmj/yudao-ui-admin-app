/**
 * 云盘页面共享样式
 * 由 CloudPageStyles、CloudFilesStyles、CloudSharesStyles、CloudTransferStyles、CloudModalStyles 合并而成
 */
import { StyleSheet } from 'react-native';
import { cloudPageStyles } from './CloudPageStyles';
import { cloudFilesStyles } from './CloudFilesStyles';
import { cloudSharesStyles } from './CloudSharesStyles';
import { cloudTransferStyles } from './CloudTransferStyles';
import { cloudModalStyles } from './CloudModalStyles';

export const cloudStyles = StyleSheet.create(
  Object.assign({}, cloudPageStyles, cloudFilesStyles, cloudSharesStyles, cloudTransferStyles, cloudModalStyles) as Record<string, object>
);
