/**
 * RNOH 包工厂：创建 ArkTS 侧 RNPackage 列表。
 */
import { RNPackageContext, RNPackage } from '@rnoh/react-native-openharmony/ts';
import { AsyncStoragePackage } from '@react-native-oh-tpl/async-storage/ts';
import { NetInfoPackage } from '@react-native-oh-tpl/netinfo/ts';
import { SafeAreaViewPackage } from '@react-native-oh-tpl/react-native-safe-area-context/ts';
import { WebViewPackage } from '@react-native-oh-tpl/react-native-webview/ts';
import { ImagePickerViewPackage } from '@react-native-oh-tpl/react-native-image-picker/ts';
import { DocumentPickerPackage } from './documentPicker/DocumentPickerPackage';
import { MediaLibraryPackage } from './mediaLibrary/MediaLibraryPackage';
import { HarmonyAudioPackage } from './audio/HarmonyAudioPackage';
import { HuaweiPushPackage } from './huaweiPush/HuaweiPushPackage';
import { MeetingPackage } from './meeting/MeetingPackage';
import { HarmonyRdbPackage } from './rdb/HarmonyRdbPackage';
import { LocalDbPackage } from './localDb/LocalDbPackage';

export function createRNPackages(ctx: RNPackageContext): RNPackage[] {
  return [
    new AsyncStoragePackage(ctx),
    new NetInfoPackage(ctx),
    new SafeAreaViewPackage(ctx),
    new WebViewPackage(ctx),
    new ImagePickerViewPackage(ctx),
    new DocumentPickerPackage(ctx),
    new MediaLibraryPackage(ctx),
    new HarmonyAudioPackage(ctx),
    new HuaweiPushPackage(ctx),
    new MeetingPackage(ctx),
    new HarmonyRdbPackage(ctx),
    new LocalDbPackage(ctx),
  ];
}
