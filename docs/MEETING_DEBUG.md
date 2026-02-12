# 会议室数据获取问题排查指南

## 🐛 问题描述

App端显示"暂无会议室"，数据没有正确加载。

---

## ✅ 已修复的问题

### 1. 缺少状态过滤
**问题**：App端没有过滤会议室状态，可能获取到了禁用的会议室。

**修复**：
```typescript
// 修复前
const rooms = Array.isArray(res) ? res : [];
setList(rooms);

// 修复后
const activeRooms = rooms.filter((r) => r.status === 0);  // status 0=开启，1=禁用
setList(activeRooms);
```

### 2. 返回格式兼容性
**问题**：后端可能返回不同格式的数据（数组、`{list}` 或 `{data}`）。

**修复**：
```typescript
// 兼容多种返回格式
let rooms: MeetingRoomVO[] = [];
if (Array.isArray(res)) {
  rooms = res;
} else if (res && typeof res === 'object') {
  if (Array.isArray((res as any).list)) {
    rooms = (res as any).list;
  } else if (Array.isArray((res as any).data)) {
    rooms = (res as any).data;
  }
}
```

### 3. 增强日志输出
**新增**：详细的调试日志，方便排查问题。

```typescript
console.log('[会议室] 开始加载数据...');
console.log('[会议室] API返回原始数据:', res);
console.log('[会议室] 解析后的rooms数组:', rooms);
console.log(`[会议室] 总数: ${rooms.length}, 开启状态: ${activeRooms.length}`);
```

---

## 🔍 排查步骤

### 步骤1：检查后端服务

```bash
# 检查后端服务是否运行
curl http://localhost:48080/admin-api/meeting-room/simple-list \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**预期返回**：
```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "name": "会议室A",
      "status": 0,  // 0=开启，1=禁用
      "capacity": 10
    }
  ]
}
```

### 步骤2：检查数据库

```sql
-- 查看所有会议室
SELECT id, name, status FROM meeting_room;

-- 查看开启状态的会议室
SELECT id, name, status FROM meeting_room WHERE status = 0;
```

**确认**：
- ✅ 数据库中有会议室记录
- ✅ 至少有一个会议室的 `status = 0`（开启状态）

### 步骤3：查看App日志

在Expo开发工具或iOS模拟器控制台中查看日志：

```
[会议室] 开始加载数据...
[会议室] API返回原始数据: {...}
[会议室] 解析后的rooms数组: [...]
[会议室] 总数: X, 开启状态: Y
```

**正常情况**：
- `总数 > 0` 且 `开启状态 > 0`

**异常情况分析**：
- `总数 = 0`：后端接口没有返回数据，检查后端服务和数据库
- `开启状态 = 0`：所有会议室都是禁用状态，需要在管理后台开启

### 步骤4：检查Token

```typescript
// 查看当前Token是否有效
import { getToken } from '@/src/store/auth';
console.log('Current Token:', getToken());
```

如果Token无效或过期，会导致401错误。

---

## 🛠️ 常见问题

### Q1: 显示"暂无会议室"

**可能原因**：
1. ❌ 数据库中没有会议室记录
2. ❌ 所有会议室的 `status = 1`（禁用状态）
3. ❌ 后端接口返回空数据
4. ❌ 网络请求失败
5. ❌ Token过期或无效

**解决方法**：
```bash
# 1. 在Web管理后台添加会议室
# 访问：http://localhost/hr/meeting/meeting-room
# 添加会议室并确保状态为"开启"

# 2. 或者直接在数据库插入测试数据
INSERT INTO meeting_room (name, location, capacity, status, sort) 
VALUES ('会议室A', '1楼', 10, 0, 1);
```

### Q2: 网络请求失败

**检查API配置**：
```typescript
// src/config.ts
export const config = {
  API_BASE_URL: 'http://localhost:48080/admin-api',  // 确保地址正确
  ...
};
```

**iOS模拟器特殊处理**：
- iOS模拟器中 `localhost` 可以直接访问
- iOS真机需要使用电脑的局域网IP（如 `http://192.168.1.100:48080`）

### Q3: 后端返回格式不对

**检查后端Controller**：
```java
// MeetingRoomController.java
@GetMapping("/simple-list")
public CommonResult<List<MeetingRoomRespVO>> getSimpleList() {
    List<MeetingRoomDO> list = meetingRoomService.getList();
    return success(convertList(list, MeetingRoomRespVO.class));
}
```

**确保返回格式**：
```json
{
  "code": 0,
  "data": [...]  // 或 "list": [...]
}
```

### Q4: Status字段含义

| status值 | 含义 | 是否显示 |
|----------|------|----------|
| 0 | 开启 | ✅ 显示 |
| 1 | 禁用 | ❌ 不显示 |

**修改状态**：
```sql
-- 将会议室设置为开启状态
UPDATE meeting_room SET status = 0 WHERE id = 1;

-- 将会议室设置为禁用状态
UPDATE meeting_room SET status = 1 WHERE id = 1;
```

---

## 📊 对比Web端和App端

### Web端实现 (`src/views/hr/meeting/index.vue`)

```typescript
const res = await MeetingRoomApi.getPage({ pageNo: 1, pageSize: 100 })
const list = res?.list ?? []
// 过滤开启状态的会议室
roomList.value = list.filter((r: any) => r.status === 0)
```

### App端实现 (`app/meeting/index.tsx`)

```typescript
const res = await getMeetingRoomSimpleList();
// 兼容多种格式
let rooms: MeetingRoomVO[] = [];
if (Array.isArray(res)) {
  rooms = res;
} else if (res?.list) {
  rooms = res.list;
} else if (res?.data) {
  rooms = res.data;
}
// 过滤开启状态的会议室（新增）
const activeRooms = rooms.filter((r) => r.status === 0);
setList(activeRooms);
```

---

## 🧪 测试验证

### 1. 添加测试数据

```sql
-- 插入测试会议室
INSERT INTO meeting_room (name, location, capacity, equipment, status, sort, remark)
VALUES 
  ('会议室A', '1楼东侧', 10, '投影仪,白板', 0, 1, '小型会议室'),
  ('会议室B', '2楼西侧', 20, '投影仪,白板,音响', 0, 2, '中型会议室'),
  ('会议室C', '3楼', 50, '投影仪,白板,音响,视频会议', 0, 3, '大型会议室');
```

### 2. 重启App

```bash
# 清除缓存重启
expo start -c
```

### 3. 查看日志

打开React Native Debugger或查看Expo日志：

```
[会议室] 开始加载数据...
[会议室] API返回原始数据: [Object]
[会议室] 解析后的rooms数组: Array(3)
[会议室] 总数: 3, 开启状态: 3
```

### 4. 验证显示

✅ 应该能看到3个会议室卡片
✅ 每个卡片显示会议室名称、容量和时间轴

---

## 📝 调试技巧

### 1. 使用React Native Debugger

```bash
# 安装React Native Debugger
brew install --cask react-native-debugger

# 在iOS模拟器中打开调试菜单
# 按 ⌘ + D，选择 "Debug"
```

### 2. 查看网络请求

在Chrome DevTools的Network标签中查看所有API请求：
- 请求URL是否正确
- 请求Header中Token是否存在
- 响应状态码是否200
- 响应数据格式是否正确

### 3. 断点调试

在代码中添加断点：
```typescript
const load = useCallback(async () => {
  try {
    const res = await getMeetingRoomSimpleList();
    debugger;  // 在这里设置断点
    // ...
  }
}, []);
```

---

## 🚀 快速修复清单

- [ ] 确认后端服务已启动（`http://localhost:48080`）
- [ ] 确认数据库中有会议室数据
- [ ] 确认至少有一个会议室 `status = 0`（开启）
- [ ] 清除App缓存重启（`expo start -c`）
- [ ] 查看控制台日志确认数据加载
- [ ] 检查Token是否有效
- [ ] 下拉刷新页面

---

## 📞 仍然无法解决？

1. 查看完整的控制台日志
2. 检查后端日志是否有错误
3. 使用Postman测试后端接口
4. 提供以下信息：
   - 控制台完整日志
   - 后端返回的原始数据
   - 数据库查询结果
   - 网络请求详情

---

## 📚 相关文档

- [会议室功能设计](../../yudao-ui-admin-vue3/docs/MEETING_ROOM_DESIGN.md)
- [后端修复文档](../../yudao-ui-admin-vue3/docs/BACKEND_FIX_INFRA.md)
- [API文档](http://localhost:48080/doc.html)
