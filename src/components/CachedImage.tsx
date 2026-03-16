/**
 * CachedImage — drop-in replacement for RN <Image> using expo-image
 * Provides disk caching (100MB), blurhash placeholders, and better performance.
 * Falls back to RN Image on HarmonyOS where expo-image is unavailable.
 */
import React from 'react';
import { Platform, Image as RNImage, type ImageStyle, type StyleProp } from 'react-native';

let ExpoImage: React.ComponentType<{
  source: { uri: string } | number;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain' | 'fill' | 'none';
  placeholder?: { blurhash?: string };
  cachePolicy?: 'memory-disk' | 'memory' | 'disk' | 'none';
  transition?: number;
  accessibilityLabel?: string;
  [key: string]: unknown;
}> | null = null;

if (Platform.OS === 'ios' || Platform.OS === 'android') {
  try {
    const mod = require('expo-image');
    ExpoImage = mod.Image;
  } catch {
    // expo-image not installed, fallback to RN Image
  }
}

type CachedImageProps = {
  source: { uri: string } | number;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain' | 'fill' | 'none';
  blurhash?: string;
  accessibilityLabel?: string;
};

export function CachedImage({ source, style, contentFit = 'cover', blurhash, accessibilityLabel }: CachedImageProps) {
  if (ExpoImage) {
    return (
      <ExpoImage
        source={source}
        style={style}
        contentFit={contentFit}
        placeholder={blurhash ? { blurhash } : undefined}
        cachePolicy="memory-disk"
        transition={200}
        accessibilityLabel={accessibilityLabel}
      />
    );
  }
  // Fallback for HarmonyOS
  return (
    <RNImage
      source={typeof source === 'number' ? source : source}
      style={style}
      resizeMode={contentFit === 'contain' ? 'contain' : 'cover'}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
