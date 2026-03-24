/**
 * 文件来源选择底部弹窗 — iOS ActionSheet 风格（云盘文件 / 本地文件 + 取消）
 */
import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

interface FileSourceSheetProps {
  visible: boolean;
  onClose: () => void;
  onLocalFile: () => void;
  onCloudFile: () => void;
  bottomInset?: number;
}

export function FileSourceSheet({
  visible,
  onClose,
  onLocalFile,
  onCloudFile,
  bottomInset = 0,
}: FileSourceSheetProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.container, { paddingBottom: bottomInset || 8 }]}>
          {/* 选项组 */}
          <View style={styles.group}>
            <Pressable
              style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              onPress={onCloudFile}
            >
              <Text style={styles.optionText}>{t('im.cloudFile')}</Text>
            </Pressable>
            <View style={styles.divider} />
            <Pressable
              style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              onPress={onLocalFile}
            >
              <Text style={styles.optionText}>{t('im.localFile')}</Text>
            </Pressable>
          </View>

          {/* 取消按钮 — 与选项组分离 */}
          <Pressable
            style={({ pressed }) => [styles.cancelBtn, pressed && styles.optionPressed]}
            onPress={onClose}
          >
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  container: {
    paddingHorizontal: 8,
  },
  group: {
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
  },
  option: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  optionPressed: { backgroundColor: '#f2f2f2' },
  optionText: {
    fontSize: 17,
    color: '#333',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e0e0e0',
  },
  cancelBtn: {
    backgroundColor: '#fff',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  cancelText: {
    fontSize: 17,
    color: '#333',
  },
});
