/**
 * Ionicons 图标名 → ionicons 包导出名映射（kebab-case → camelCase）
 * 鸿蒙端用 ionicons SVG 渲染，与 iOS/Android 视觉统一。
 */
const ION_NAME_MAP: Record<string, string> = {
  'grid-outline': 'gridOutline',
  'people-outline': 'peopleOutline',
  'qr-code-outline': 'qrCodeOutline',
  'chevron-forward': 'chevronForward',
  'chevron-back': 'chevronBack',
  'search': 'search',
  'search-outline': 'searchOutline',
  'add': 'add',
  'add-circle-outline': 'addCircleOutline',
  'close': 'close',
  'close-circle': 'closeCircle',
  'close-circle-outline': 'closeCircleOutline',
  'checkmark-circle': 'checkmarkCircle',
  'chatbubble-outline': 'chatbubbleOutline',
  'document-outline': 'documentOutline',
  'ellipsis-horizontal': 'ellipsisHorizontal',
  'ellipsis-horizontal-outline': 'ellipsisHorizontalOutline',
  'chevron-down': 'chevronDown',
  'arrow-up': 'arrowUp',
  'mic': 'mic',
  'mic-outline': 'micOutline',
  'happy-outline': 'happyOutline',
  'image-outline': 'imageOutline',
  'camera-outline': 'cameraOutline',
  'folder-outline': 'folderOutline',
  'copy-outline': 'copyOutline',
  'arrow-redo-outline': 'arrowRedoOutline',
  'trash-outline': 'trashOutline',
  'checkbox-outline': 'checkboxOutline',
  'arrow-undo-outline': 'arrowUndoOutline',
  'text-outline': 'textOutline',
};

export function getIonSvgUri(name: string): string | null {
  const camelName = ION_NAME_MAP[name] ?? name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  try {
    const icons = require('ionicons/icons');
    const uri = icons[camelName];
    return typeof uri === 'string' ? uri : null;
  } catch {
    return null;
  }
}
