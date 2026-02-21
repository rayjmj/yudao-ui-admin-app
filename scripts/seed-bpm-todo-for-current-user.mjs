#!/usr/bin/env node
/**
 * 为当前登录用户生成 BPM 测试待办数据（Web 端「我审批的 - 待办」会多出几条）
 *
 * 使用前：
 * 1. 确保 yudao-cloud 已启动（如 http://localhost:48080）
 * 2. 设置环境变量（或命令行传参）：
 *    API_BASE_URL  可选，默认 http://localhost:48080
 *    ADMIN_USERNAME 必填，与 Web 端登录账号一致
 *    ADMIN_PASSWORD 必填，与 Web 端登录密码一致
 *    COUNT          可选，创建几条待办，默认 3
 *
 * 运行示例：
 *   ADMIN_USERNAME=admin ADMIN_PASSWORD=admin123 node scripts/seed-bpm-todo-for-current-user.mjs
 *   COUNT=5 ADMIN_USERNAME=your ADMIN_PASSWORD=your node scripts/seed-bpm-todo-for-current-user.mjs
 */

const API_BASE = (process.env.API_BASE_URL || 'http://localhost:48080').replace(/\/+$/, '');
const BASE_URL = API_BASE.includes('/admin-api') ? API_BASE : `${API_BASE}/admin-api`;
const USERNAME = process.env.ADMIN_USERNAME;
const PASSWORD = process.env.ADMIN_PASSWORD;
const COUNT = Math.min(Number(process.env.COUNT) || 3, 10);
const TENANT_ID = process.env.TENANT_ID || '1';

const START_USER_SELECT_STRATEGY = 35; // 发起人自选

function log(...args) {
  console.log('[seed-bpm-todo]', ...args);
}

function err(...args) {
  console.error('[seed-bpm-todo]', ...args);
}

async function request(method, path, body, token) {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    'tenant-id': TENANT_ID,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Invalid JSON: ${text.slice(0, 200)}`);
  }
  const code = data?.code ?? res.status;
  if (code !== 0 && code !== 200) {
    throw new Error(data?.msg ?? data?.message ?? `HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return data?.data ?? data;
}

async function login() {
  if (!USERNAME || !PASSWORD) {
    err('请设置环境变量 ADMIN_USERNAME 和 ADMIN_PASSWORD（与 Web 端登录账号一致）');
    process.exit(1);
  }
  log('登录:', USERNAME);
  const data = await request('POST', '/system/auth/login', {
    username: USERNAME,
    password: PASSWORD,
    captchaVerification: undefined,
  });
  if (!data?.userId || !data?.accessToken) {
    throw new Error('登录返回缺少 userId 或 accessToken');
  }
  log('登录成功, userId:', data.userId);
  return { userId: data.userId, token: data.accessToken };
}

async function getSimpleDefinitionList(token) {
  const list = await request('GET', '/bpm/process-definition/simple-list', null, token);
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('没有可用的流程定义，请先在流程模型中发布至少一个流程');
  }
  return list;
}

async function getApprovalDetail(processDefinitionId, token) {
  const q = new URLSearchParams({ processDefinitionId });
  const data = await request(
    'GET',
    `/bpm/process-instance/get-approval-detail?${q}`,
    null,
    token
  );
  return data;
}

function getStartUserSelectNodeIds(activityNodes) {
  if (!Array.isArray(activityNodes)) return [];
  return activityNodes
    .filter((n) => Number(n.candidateStrategy) === START_USER_SELECT_STRATEGY)
    .map((n) => n.id)
    .filter(Boolean);
}

function buildMinimalVariables(definitionKey) {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const base = {
    reason: '测试待办数据',
    leaveType: '事假',
    startTime: fmt(start),
    endTime: fmt(end),
    remarks: '由 seed-bpm-todo 脚本生成',
  };
  if (String(definitionKey).includes('attendance')) return base;
  return { ...base, type: '其他' };
}

async function createProcessInstance(definitionId, definitionKey, startUserSelectAssignees, variables, token) {
  await request(
    'POST',
    '/bpm/process-instance/create',
    {
      processDefinitionId: definitionId,
      variables: variables || buildMinimalVariables(definitionKey),
      startUserSelectAssignees,
    },
    token
  );
}

async function main() {
  try {
    const { userId, token } = await login();
    const definitions = await getSimpleDefinitionList(token);
    log('流程定义数量:', definitions.length);

    let created = 0;
    for (let i = 0; i < COUNT; i++) {
      const def = definitions[i % definitions.length];
      const defId = def.id;
      const defKey = def.key || '';
      const defName = def.name || defId;

      const detail = await getApprovalDetail(defId, token);
      const nodeIds = getStartUserSelectNodeIds(detail?.activityNodes);

      if (nodeIds.length === 0) {
        log(`流程「${defName}」无发起人自选节点，跳过（可选用带「发起人自选」的流程）`);
        continue;
      }

      const startUserSelectAssignees = {};
      nodeIds.forEach((id) => {
        startUserSelectAssignees[id] = [userId];
      });

      const variables = buildMinimalVariables(defKey);
      if (i > 0) variables.reason = `测试待办 ${i + 1}`;

      await createProcessInstance(defId, defKey, startUserSelectAssignees, variables, token);
      created++;
      log(`已创建第 ${created} 条: ${defName}`);
    }

    log('完成。共创建', created, '条待办，请刷新 Web 端「我审批的 - 待办」查看。');
  } catch (e) {
    err(e.message || e);
    process.exit(1);
  }
}

main();
