/**
 * 基础设施文件 API（与 Web /infra/file 一致）
 * 用于考勤打卡拍照等，上传后得到 URL 写入打卡记录，与 Web 端打卡记录联动（非企业云盘）
 */
import { config } from "@/src/config";
import { getTenantId, getToken } from "@/src/store/auth";

const PREFIX = "/infra/file";
const baseURL = config.API_BASE_URL;

/** 上传文件到基础设施（返回可访问的 URL，供考勤打卡等使用） */
export async function uploadInfraFile(params: {
  uri: string;
  fileName: string;
}): Promise<string> {
  const formData = new FormData();
  formData.append("file", {
    uri: params.uri,
    name: params.fileName,
    type: "image/jpeg",
  } as any);

  const url = `${baseURL}${PREFIX}/upload`;
  const headers: Record<string, string> = {};
  const t = getToken();
  if (t) headers["Authorization"] = `Bearer ${t}`;
  const tid = getTenantId();
  if (tid) headers["tenant-id"] = tid;
  // 不设置 Content-Type，由 RN 自动添加 multipart boundary

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) throw new Error(`上传失败 HTTP ${res.status}`);
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("上传响应不是 JSON");
  }
  const code = json?.code != null ? Number(json.code) : null;
  if (code !== null && code !== 0 && code !== 200) {
    throw new Error(json?.msg || `上传失败(${code})`);
  }
  const data = json?.data ?? json;
  // 云效 /infra/file/upload 可能返回：data 为字符串 URL、数字 id、或对象 { url/path/id }
  if (typeof data === "string" && data) {
    return data.startsWith("http")
      ? data
      : `${baseURL.replace(/\/$/, "")}${data.startsWith("/") ? "" : "/"}${data}`;
  }
  if (typeof data === "number") {
    return `${baseURL}${PREFIX}/download?id=${data}`;
  }
  if (data && typeof data === "object") {
    const fileUrl = data.url ?? data.path;
    if (typeof fileUrl === "string" && fileUrl) {
      return fileUrl.startsWith("http")
        ? fileUrl
        : `${baseURL.replace(/\/$/, "")}${fileUrl.startsWith("/") ? "" : "/"}${fileUrl}`;
    }
    if (data.id != null) {
      return `${baseURL}${PREFIX}/download?id=${data.id}`;
    }
  }
  throw new Error("上传成功但未返回文件地址");
}
