/**
 * DocumentPicker TurboModule — 鸿蒙文件选择器
 * 使用 @ohos.file.picker 的 DocumentViewPicker，支持选择任意文件类型。
 * 不依赖 @rnoh/react-native-openharmony/generated/ts，避免 codegen 版本问题。
 */
import { TurboModule } from '@rnoh/react-native-openharmony/ts';
import type { TurboModuleContext } from '@rnoh/react-native-openharmony/ts';
import picker from '@ohos.file.picker';
import fileuri from '@ohos.file.fileuri';
import fs from '@ohos.file.fs';
import util from '@ohos.util';

const CANCELED_MSG = 'DOCUMENT_PICKER_CANCELED';

/* ArkTS 要求对象字面量必须对应声明的 class/interface */

class EmptyConstants {
  constructor() {}
}

class DirectoryResult {
  uri: string = '';
}

class ReadOpt {
  offset: number = 0;
  length: number = 0;
}

class WriteOpt {
  offset: number = 0;
  length: number = 0;
}

interface PickOptions {
  type?: string[];
  copyTo?: string;
  allowMultiSelection?: boolean;
}

class PickResult {
  uri: string = '';
  name: string | null = null;
  type: string | null = null;
  size: number | null = null;
  fileCopyUri: string | null = null;
  copyError?: string;
}

export class DocumentPickerTurboModule extends TurboModule {
  static readonly NAME = 'RNDocumentPicker';

  private mimeMap: Map<string, string> = new Map();

  constructor(ctx: TurboModuleContext) {
    super(ctx);
    this.initMimeMap();
  }

  private initMimeMap(): void {
    this.mimeMap.set('.pdf', 'application/pdf');
    this.mimeMap.set('.doc', 'application/msword');
    this.mimeMap.set('.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    this.mimeMap.set('.xls', 'application/vnd.ms-excel');
    this.mimeMap.set('.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    this.mimeMap.set('.ppt', 'application/vnd.ms-powerpoint');
    this.mimeMap.set('.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    this.mimeMap.set('.txt', 'text/plain');
    this.mimeMap.set('.csv', 'text/csv');
    this.mimeMap.set('.zip', 'application/zip');
    this.mimeMap.set('.rar', 'application/x-rar-compressed');
    this.mimeMap.set('.7z', 'application/x-7z-compressed');
    this.mimeMap.set('.json', 'application/json');
    this.mimeMap.set('.xml', 'application/xml');
    this.mimeMap.set('.html', 'text/html');
    this.mimeMap.set('.jpg', 'image/jpeg');
    this.mimeMap.set('.jpeg', 'image/jpeg');
    this.mimeMap.set('.png', 'image/png');
    this.mimeMap.set('.gif', 'image/gif');
    this.mimeMap.set('.webp', 'image/webp');
    this.mimeMap.set('.bmp', 'image/bmp');
    this.mimeMap.set('.svg', 'image/svg+xml');
    this.mimeMap.set('.mp4', 'video/mp4');
    this.mimeMap.set('.mov', 'video/quicktime');
    this.mimeMap.set('.avi', 'video/x-msvideo');
    this.mimeMap.set('.mkv', 'video/x-matroska');
    this.mimeMap.set('.mp3', 'audio/mpeg');
    this.mimeMap.set('.wav', 'audio/wav');
    this.mimeMap.set('.aac', 'audio/aac');
    this.mimeMap.set('.ogg', 'audio/ogg');
    this.mimeMap.set('.flac', 'audio/flac');
    this.mimeMap.set('.m4a', 'audio/mp4');
    this.mimeMap.set('.apk', 'application/vnd.android.package-archive');
  }

  getConstants(): EmptyConstants {
    return new EmptyConstants();
  }

  /**
   * 选择文件
   */
  async pick(options: PickOptions): Promise<PickResult[]> {
    const docPicker = new picker.DocumentViewPicker();
    const selectOpt = new picker.DocumentSelectOptions();

    if (!options.allowMultiSelection) {
      selectOpt.maxSelectNumber = 1;
    }

    if (Array.isArray(options.type) && options.type.length > 0) {
      const suffixes: string[] = [];
      for (const t of options.type) {
        const parts = t.split(' ');
        for (const p of parts) {
          suffixes.push(p);
        }
      }
      if (canIUse('SystemCapability.FileManagement.UserFileService.FolderSelection')) {
        selectOpt.fileSuffixFilters = suffixes;
      }
    }

    if (canIUse('SystemCapability.FileManagement.UserFileService.FolderSelection')) {
      selectOpt.selectMode = picker.DocumentSelectMode.FILE;
    }

    const uris = await docPicker.select(selectOpt);
    if (!uris || !uris.length) {
      throw new Error(CANCELED_MSG);
    }

    const results: PickResult[] = [];
    for (const uri of uris) {
      results.push(await this.parseFile(uri, options.copyTo));
    }
    return results;
  }

  async releaseSecureAccess(_uris: string[]): Promise<void> {
    return;
  }

  async pickDirectory(): Promise<DirectoryResult> {
    const docPicker = new picker.DocumentViewPicker();
    const selectOpt = new picker.DocumentSelectOptions();
    if (canIUse('SystemCapability.FileManagement.UserFileService.FolderSelection')) {
      selectOpt.selectMode = picker.DocumentSelectMode.FOLDER;
    }
    const uris = await docPicker.select(selectOpt);
    const result = new DirectoryResult();
    result.uri = uris[0];
    return result;
  }

  private async parseFile(uri: string, copyTo?: string): Promise<PickResult> {
    const fUri = new fileuri.FileUri(uri);
    const filename = fUri.name;
    const dotIdx = filename.lastIndexOf('.');
    const ext = dotIdx >= 0 ? filename.substring(dotIdx) : '';
    const mimeType = this.guessMimeType(ext);

    let fileSize: number = 0;
    try {
      const stat = await fs.stat(fUri.path);
      fileSize = stat.size;
    } catch (_) {
      // ignore
    }

    const result = new PickResult();
    result.uri = fUri.path;
    result.name = filename;
    result.type = mimeType;
    result.size = fileSize;
    result.fileCopyUri = null;

    if (copyTo) {
      try {
        const dirPath = copyTo === 'cachesDirectory'
          ? this.ctx.uiAbilityContext.cacheDir
          : this.ctx.uiAbilityContext.filesDir;
        const destDir = dirPath + '/' + util.generateRandomUUID();
        const destFile = destDir + '/' + filename;
        await fs.mkdir(destDir, true);
        await this.copyFile(fUri.path, destFile);
        result.fileCopyUri = destFile;
      } catch (e) {
        result.copyError = String(e);
      }
    }

    return result;
  }

  private async copyFile(src: string, dest: string): Promise<void> {
    const srcFile = fs.openSync(src, fs.OpenMode.READ_ONLY);
    const destFile = fs.openSync(dest, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY);
    const bufSize = 4096;
    const buf = new ArrayBuffer(bufSize);
    let offset = 0;

    const readOpt = new ReadOpt();
    readOpt.offset = 0;
    readOpt.length = bufSize;
    let readLen = fs.readSync(srcFile.fd, buf, readOpt);

    while (readLen > 0) {
      const writeOpt = new WriteOpt();
      writeOpt.offset = 0;
      writeOpt.length = readLen;
      fs.writeSync(destFile.fd, buf, writeOpt);
      offset += readLen;
      const nextReadOpt = new ReadOpt();
      nextReadOpt.offset = offset;
      nextReadOpt.length = bufSize;
      readLen = fs.readSync(srcFile.fd, buf, nextReadOpt);
    }
    fs.closeSync(srcFile);
    fs.closeSync(destFile);
  }

  private guessMimeType(ext: string): string {
    const val = this.mimeMap.get(ext.toLowerCase());
    if (val) {
      return val;
    }
    return 'application/octet-stream';
  }
}
