/**
 * 类型声明：expo-* 模块由 shims/ 提供（Harmony RNOH 桥接），此处声明以满足 TS 检查
 */
declare module 'expo-image-picker' {
  export type ImagePickerResult = {
    cancelled?: boolean;
    canceled?: boolean;
    assets?: Array<{
      uri: string;
      width?: number;
      height?: number;
      type?: string;
      fileName?: string;
    }>;
  };
  export function launchImageLibraryAsync(options?: {
    mediaTypes?: string | string[];
    allowsEditing?: boolean;
    quality?: number;
    allowsMultipleSelection?: boolean;
    selectionLimit?: number;
    presentationStyle?: number;
  }): Promise<ImagePickerResult>;
  export function launchCameraAsync(options?: {
    mediaTypes?: string | string[];
    allowsEditing?: boolean;
    quality?: number;
  }): Promise<ImagePickerResult>;
  export function requestMediaLibraryPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export function requestCameraPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export const MediaTypeOptions: Record<string, string>;
  export const UIImagePickerPresentationStyle: Record<string, number>;
}

declare module 'expo-document-picker' {
  export type DocumentPickerResult = {
    canceled: boolean;
    assets?: Array<{ uri: string; name: string; mimeType?: string; size?: number }>;
  };
  export function getDocumentAsync(options?: {
    type?: string | string[];
    copyToCacheDirectory?: boolean;
  }): Promise<DocumentPickerResult>;
}

declare module 'expo-media-library' {
  export type MediaTypeValue = 'audio' | 'photo' | 'video' | 'unknown' | 'pairedVideo';
  export type SortByKey = 'default' | 'mediaType' | 'width' | 'height' | 'creationTime' | 'modificationTime' | 'duration';
  export type SortByValue = [SortByKey, boolean] | SortByKey;
  export type Asset = {
    id: string;
    filename: string;
    uri: string;
    mediaType: MediaTypeValue;
    width: number;
    height: number;
    creationTime: number;
    modificationTime: number;
    duration: number;
    albumId?: string;
  };
  export type AssetsOptions = {
    first?: number;
    after?: string;
    album?: string;
    sortBy?: SortByValue[] | SortByValue;
    mediaType?: MediaTypeValue[] | MediaTypeValue;
    createdAfter?: Date | number;
    createdBefore?: Date | number;
  };
  export type PagedInfo<T> = {
    assets: T[];
    endCursor: string;
    hasNextPage: boolean;
    totalCount: number;
  };
  export function requestPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export function getPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export function createAssetAsync(localUri: string): Promise<Asset>;
  export function saveToLibraryAsync(localUri: string): Promise<void>;
  export function getAssetsAsync(options?: AssetsOptions): Promise<PagedInfo<Asset>>;
  export function getAlbumsAsync(): Promise<unknown[]>;
  export const MediaType: {
    audio: 'audio';
    photo: 'photo';
    video: 'video';
    unknown: 'unknown';
  };
  export const SortBy: {
    default: 'default';
    mediaType: 'mediaType';
    width: 'width';
    height: 'height';
    creationTime: 'creationTime';
    modificationTime: 'modificationTime';
    duration: 'duration';
  };
}

declare module 'expo-location' {
  export type LocationObject = {
    coords: { latitude: number; longitude: number; altitude?: number; accuracy?: number };
    timestamp: number;
  };
  export type GeocodeResult = {
    city?: string;
    region?: string;
    district?: string;
    street?: string;
    streetNumber?: string;
    name?: string;
    country?: string;
  };
  export function getCurrentPositionAsync(options?: unknown): Promise<LocationObject>;
  export function requestForegroundPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export function getForegroundPermissionsAsync(): Promise<{ status: string; granted: boolean }>;
  export function reverseGeocodeAsync(options: { latitude: number; longitude: number }): Promise<GeocodeResult[]>;
  export const Accuracy: Record<string, number>;
}

declare module 'expo-constants' {
  const Constants: {
    expoConfig?: { name?: string; extra?: Record<string, unknown> };
    manifest?: unknown;
    appOwnership?: string | null;
    executionEnvironment?: string;
  };
  export default Constants;
}
