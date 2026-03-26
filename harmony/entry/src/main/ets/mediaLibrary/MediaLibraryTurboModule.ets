/**
 * MediaLibrary TurboModule — 鸿蒙端文件操作 & 保存到相册
 *
 * RNOH ArkTSTurboModule 桥接不支持 async 返回值（Promise 被序列化为 {}），
 * 异步操作采用"同步启动 + emitDeviceEvent 回调"模式。
 */
import { TurboModule } from '@rnoh/react-native-openharmony/ts';
import type { TurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import photoAccessHelper from '@ohos.file.photoAccessHelper';
import abilityAccessCtrl, { Permissions } from '@ohos.abilityAccessCtrl';
import fs from '@ohos.file.fs';
import http from '@ohos.net.http';
import util from '@ohos.util';

class WriteOpt {
  offset: number = 0;
  length: number = 0;
}

// ── 事件基类 ─────────────────────────────────────────────────

interface EventData {}

class SaveResultEvent implements EventData {
  success: boolean = false;
  uri: string = '';
  error: string = '';
}

class FileWriteResultEvent implements EventData {
  ok: boolean = false;
  error: string = '';
}

interface RnInstanceLike {
  emitDeviceEvent?: (name: string, data: EventData) => void;
}

interface CtxWithRnInstance {
  rnInstance?: RnInstanceLike;
}

export class MediaLibraryTurboModule extends TurboModule {
  static readonly NAME = 'RNMediaLibrary';

  private videoExts: Set<string> = new Set([
    '.mp4', '.mov', '.avi', '.mkv', '.wmv', '.flv', '.webm', '.3gp'
  ]);

  // ── 同步方法 ───────────────────────────────────────────────

  /** 返回应用沙箱 filesDir 的真实路径 */
  getAppFilesDir(): string {
    return this.ctx.uiAbilityContext.filesDir;
  }

  /** 检查文件是否存在 */
  fileExists(filePath: string): string {
    try {
      fs.accessSync(filePath);
      return 'true';
    } catch (_) {
      return 'false';
    }
  }

  // ── 文件写入（异步，供 JS 端 XHR 下载后持久化数据）──────

  /** 将 base64 编码的数据解码后写入磁盘文件（完全异步，不阻塞主线程） */
  writeBase64ToFile(destPath: string, base64Data: string): string {
    console.info('[MediaLibrary] writeBase64ToFile start: ' + destPath + ' (' + base64Data.length.toString() + ' chars)');
    setTimeout(() => {
      this.doWriteBase64ToFile(destPath, base64Data);
    }, 0);
    return '{"pending":true}';
  }

  private async doWriteBase64ToFile(destPath: string, base64Data: string): Promise<void> {
    const result = new FileWriteResultEvent();
    try {
      // 创建父目录（极快，可同步）
      const lastSlash = destPath.lastIndexOf('/');
      if (lastSlash > 0) {
        try { fs.mkdirSync(destPath.substring(0, lastSlash), true); } catch (_) {}
      }

      // 1. string → Uint8Array：TextEncoder 是 C++ 原生实现，极快
      const textEncoder = new util.TextEncoder();
      const base64Bytes = textEncoder.encodeInto(base64Data);

      // 2. base64 解码：用 async decode()，主线程在解码期间不阻塞
      const helper = new util.Base64Helper();
      const decoded = await helper.decode(base64Bytes);

      // 3. 删除旧文件
      try { fs.unlinkSync(destPath); } catch (_) {}

      // 4. 异步写入文件，主线程在 I/O 期间不阻塞
      const file = await fs.open(destPath, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY);
      const writeOpt = new WriteOpt();
      writeOpt.offset = 0;
      writeOpt.length = decoded.byteLength;
      await fs.write(file.fd, decoded.buffer, writeOpt);
      await fs.close(file);

      console.info('[MediaLibrary] writeBase64ToFile done: ' + decoded.byteLength.toString() + ' bytes → ' + destPath);
      result.ok = true;
    } catch (e) {
      result.error = (e as Error).message || String(e);
      console.error('[MediaLibrary] writeBase64ToFile error: ' + result.error);
    }
    this.emitEvent('FileWriteResult', result);
  }

  // ── 保存到相册（同步启动 + 事件回调）──────────────────────

  /** 从本地文件保存到相册 */
  saveToAlbum(localUri: string, mediaType: string): string {
    console.info('[MediaLibrary] saveToAlbum called: ' + localUri);
    setTimeout(() => {
      this.doSaveLocal(localUri, mediaType);
    }, 0);
    return '{"pending":true}';
  }

  private async doSaveLocal(localUri: string, mediaType: string): Promise<void> {
    const resultEvent = new SaveResultEvent();
    try {
      const context = this.ctx.uiAbilityContext;

      let filePath = localUri;
      if (filePath.startsWith('file://')) {
        filePath = filePath.substring(7);
      }
      console.info('[MediaLibrary] doSaveLocal filePath=' + filePath);

      try {
        fs.accessSync(filePath);
      } catch (_) {
        resultEvent.error = '源文件不存在: ' + filePath;
        console.error('[MediaLibrary] ' + resultEvent.error);
        this.emitEvent('MediaLibrarySaveResult', resultEvent);
        return;
      }

      // 权限请求加 5 秒超时保护（模拟器上可能永久挂起）
      console.info('[MediaLibrary] requesting permission...');
      await this.requestPermissionSafe(context);

      const ext = this.getExtension(filePath);
      const photoType = this.getPhotoType(ext, mediaType);
      const extWithoutDot = ext.startsWith('.') ? ext.substring(1) : ext;

      const phHelper = photoAccessHelper.getPhotoAccessHelper(context);
      const assetExt = this.normalizeExtForAlbum(extWithoutDot);
      console.info('[MediaLibrary] createAsset type=' + photoType.toString() + ' ext=' + assetExt);
      const assetUri = await phHelper.createAsset(photoType, assetExt);
      console.info('[MediaLibrary] asset created: ' + assetUri);

      // 异步复制到相册
      const srcFile = await fs.open(filePath, fs.OpenMode.READ_ONLY);
      const destFile = await fs.open(assetUri, fs.OpenMode.WRITE_ONLY);
      await fs.copyFile(srcFile.fd, destFile.fd);
      await fs.close(srcFile);
      await fs.close(destFile);

      console.info('[MediaLibrary] saved to album OK: ' + assetUri);
      resultEvent.success = true;
      resultEvent.uri = assetUri;
    } catch (e) {
      resultEvent.error = (e as Error).message || String(e);
      console.error('[MediaLibrary] doSaveLocal error: ' + resultEvent.error);
    }
    this.emitEvent('MediaLibrarySaveResult', resultEvent);
  }

  // ── 从 URL 直接下载并保存到相册（全原生，无 JS 数据中转）──

  /** 原生下载 + 保存到相册，完全不经过 JS 内存 */
  saveUrlToAlbum(url: string, authorization: string, tenantId: string, fileName: string): string {
    console.info('[MediaLibrary] saveUrlToAlbum: ' + fileName);
    setTimeout(() => {
      this.doSaveUrlToAlbum(url, authorization, tenantId, fileName);
    }, 0);
    return '{"pending":true}';
  }

  private async doSaveUrlToAlbum(
    url: string, authorization: string, tenantId: string, fileName: string
  ): Promise<void> {
    const resultEvent = new SaveResultEvent();
    try {
      const context = this.ctx.uiAbilityContext;
      await this.requestPermissionSafe(context);

      // 防御：JS 端可能传入 undefined/null，统一转为空字符串
      const auth = authorization ?? '';
      const tenant = tenantId ?? '';

      // 构造请求头
      let headerJson = '{}';
      if (auth.length > 0 && tenant.length > 0) {
        headerJson = '{"Authorization":"' + auth + '","tenant-id":"' + tenant + '"}';
      } else if (auth.length > 0) {
        headerJson = '{"Authorization":"' + auth + '"}';
      } else if (tenant.length > 0) {
        headerJson = '{"tenant-id":"' + tenant + '"}';
      }
      const headerObj: Object = JSON.parse(headerJson);

      // 原生 HTTP 下载（带超时，不会无限挂起）
      const httpReq = http.createHttp();
      const response = await httpReq.request(url, {
        method: http.RequestMethod.GET,
        header: headerObj,
        expectDataType: http.HttpDataType.ARRAY_BUFFER,
        connectTimeout: 15000,
        readTimeout: 60000,
      });
      httpReq.destroy();

      if (response.responseCode >= 400) {
        throw new Error('下载失败: HTTP ' + response.responseCode.toString());
      }

      const data = response.result as ArrayBuffer;
      if (!data || data.byteLength === 0) {
        throw new Error('下载数据为空');
      }

      // 写入临时文件
      const tempPath = context.tempDir + '/album_' + Date.now().toString();
      const tempFile = await fs.open(tempPath, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY);
      const writeOpt = new WriteOpt();
      writeOpt.offset = 0;
      writeOpt.length = data.byteLength;
      await fs.write(tempFile.fd, data, writeOpt);
      await fs.close(tempFile);

      // 复制到相册
      const ext = this.getExtension(fileName);
      const photoType = this.getPhotoType(ext, 'auto');
      const extWithoutDot = ext.startsWith('.') ? ext.substring(1) : ext;
      const phHelper = photoAccessHelper.getPhotoAccessHelper(context);
      const assetExt = this.normalizeExtForAlbum(extWithoutDot);
      const assetUri = await phHelper.createAsset(photoType, assetExt);

      const srcFile2 = await fs.open(tempPath, fs.OpenMode.READ_ONLY);
      const destFile2 = await fs.open(assetUri, fs.OpenMode.WRITE_ONLY);
      await fs.copyFile(srcFile2.fd, destFile2.fd);
      await fs.close(srcFile2);
      await fs.close(destFile2);

      // 清理临时文件
      try { fs.unlinkSync(tempPath); } catch (_) {}

      console.info('[MediaLibrary] saveUrlToAlbum done: ' + data.byteLength.toString() + ' bytes → ' + assetUri);
      resultEvent.success = true;
      resultEvent.uri = assetUri;
    } catch (e) {
      resultEvent.error = (e as Error).message || String(e);
      console.error('[MediaLibrary] saveUrlToAlbum error: ' + resultEvent.error);
    }
    this.emitEvent('MediaLibrarySaveResult', resultEvent);
  }

  // ── 辅助方法 ────────────────────────────────────────────────

  /**
   * 权限请求：失败不阻断流程，让 createAsset 自行决定是否报错
   */
  private async requestPermissionSafe(context: Context): Promise<void> {
    try {
      const atManager = abilityAccessCtrl.createAtManager();
      const perm: Permissions = 'ohos.permission.WRITE_IMAGEVIDEO';
      const permList: Array<Permissions> = [perm];
      const reqResult = await atManager.requestPermissionsFromUser(context, permList);
      if (reqResult.authResults[0] !== 0) {
        console.warn('[MediaLibrary] permission denied');
      }
    } catch (e) {
      console.warn('[MediaLibrary] permission request failed: ' + (e as Error).message);
    }
  }

  private getExtension(filePath: string): string {
    const dotIdx = filePath.lastIndexOf('.');
    if (dotIdx >= 0) {
      return filePath.substring(dotIdx).toLowerCase();
    }
    return '.jpg';
  }

  /** 标准化扩展名：heic → heif（HarmonyOS photoAccessHelper 使用 heif） */
  private normalizeExtForAlbum(ext: string): string {
    if (ext === 'heic') {
      return 'heif';
    }
    return ext;
  }

  private getPhotoType(ext: string, mediaType: string): photoAccessHelper.PhotoType {
    if (mediaType === 'video' || (mediaType === 'auto' && this.videoExts.has(ext))) {
      return photoAccessHelper.PhotoType.VIDEO;
    }
    return photoAccessHelper.PhotoType.IMAGE;
  }

  private emitEvent(eventName: string, data: EventData): void {
    try {
      const rnCtx = this.ctx as CtxWithRnInstance;
      rnCtx.rnInstance?.emitDeviceEvent?.(eventName, data);
    } catch (e) {
      console.error('[MediaLibrary] emitDeviceEvent failed: ' + (e as Error).message);
    }
  }
}
