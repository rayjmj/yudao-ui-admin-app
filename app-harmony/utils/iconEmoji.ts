/**
 * 鸿蒙端图标占位：用 emoji/字符替代 @expo/vector-icons，避免依赖 Expo
 */
export const ICON_EMOJI: Record<string, string> = {
  'map-marker': '📍',
  'clipboard': '📋',
  'check-square-o': '☑',
  'list-alt': '📋',
  'building-o': '🏢',
  'cloud': '☁',
  'sitemap': '🗂',
  'bullhorn': '📢',
  'newspaper-o': '📰',
  'plus-square-o': '➕',
  'send-o': '➤',
  'calendar-o': '📅',
  'plane': '✈',
  'clock-o': '🕐',
  'pencil-square-o': '✏',
  'envelope': '✉',
  'bell': '🔔',
  'user': '👤',
  'users': '👥',
  'cog': '⚙',
  'search': '🔍',
  'qrcode': '📷',
  'file-text-o': '📄',
  'folder-o': '📁',
};

export function getIconEmoji(name: string): string {
  return ICON_EMOJI[name] ?? '•';
}
