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

/**
 * FontAwesome 图标模块声明（Harmony 端使用，iOS/Android 端不安装这些包）
 */
declare module '@fortawesome/free-solid-svg-icons' {
  export const faChartBar: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faClipboard: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faLocationDot: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCloud: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faMagnifyingGlass: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faGear: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faSitemap: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCheck: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCircleCheck: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCircleXmark: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCamera: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCircleArrowUp: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCircleArrowDown: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faHouse: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faShareNodes: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faPhone: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faListUl: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faPenToSquare: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faAngleRight: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faAngleLeft: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faBullhorn: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faNewspaper: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faPlane: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faBriefcase: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faSortNumericAsc: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faMoneyBill: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faAt: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faUsers: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faFolder: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faFile: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faLink: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faImage: import('@fortawesome/fontawesome-svg-core').IconDefinition;
}

declare module '@fortawesome/free-regular-svg-icons' {
  export const faComment: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faUser: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faSquareCheck: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faBuilding: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faBell: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faTrash: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faSquarePlus: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faCalendar: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faEnvelope: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faClock: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faFileLines: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faChartBar: import('@fortawesome/fontawesome-svg-core').IconDefinition;
  export const faSquare: import('@fortawesome/fontawesome-svg-core').IconDefinition;
}

declare module '@fortawesome/fontawesome-svg-core' {
  export interface IconDefinition {
    prefix: string;
    iconName: string;
    icon: [number, number, string[], string, string | string[]];
  }
}
