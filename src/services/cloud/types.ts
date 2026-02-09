/**
 * 云盘类型（与 Web api/infra/cloud/types 一致）
 */
export interface CloudFolderVO {
  id: number;
  name: string;
  parentId: number | null;
  path: string;
  spaceType: number;
  deptId: number | null;
  userId: number | null;
  userName?: string;
  totalSize?: number;
  permission: number;
  sort: number;
  deleted: boolean;
  createTime: string;
  updateTime: string;
  children?: CloudFolderVO[];
}

export interface CloudFolderCreateReqVO {
  name: string;
  parentId: number | null;
  spaceType: number;
  deptId?: number | null;
  /** 部门云盘根目录可见范围，与 Web 一致 */
  visibleScope?: number;
  visibleUserIds?: number[];
}

export interface CloudFolderContentVO {
  folders: CloudFolderVO[];
  files: CloudFileVO[];
  total: number;
}

export interface CloudFileVO {
  id: number;
  name: string;
  originalName: string;
  folderId: number;
  path: string;
  url: string;
  size: number;
  type: string;
  extension: string;
  spaceType: number;
  deptId: number | null;
  userId: number;
  userName?: string;
  deleted: boolean;
  createTime: string;
  updateTime: string;
}
