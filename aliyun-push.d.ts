/** 类型声明：aliyun-react-native-push 由 node_modules 提供，此处仅作后备以通过 TS 检查 */
declare module 'aliyun-react-native-push' {
  export function initPush(appKey?: string, appSecret?: string): Promise<{ code: string; errorMsg?: string }>;
  export function getDeviceId(): Promise<string>;
  export function addNotificationOpenedCallback(callback: (event: unknown) => void): void;
  export function removePushCallback(): void;
  export const kAliyunPushSuccessCode: string;
}
