# App端状态标签功能

## 功能概述

在App端会议室列表页面显示会议室状态标签，与Web端保持一致的视觉效果。

## 状态定义

| 状态值 | 显示文本 | 颜色方案 | 说明 |
|--------|---------|---------|------|
| `status === 0` | 开启 | 蓝色系 | 会议室可正常使用和预定 |
| `status !== 0` | 关闭 | 灰色系 | 会议室暂停使用 |

## 实现细节

### 1. UI组件 (`app/meeting/index.tsx`)

在会议室名称右侧显示状态标签：

```tsx
<View style={styles.roomNameWrapper}>
  <Text style={styles.roomName}>{room.name}</Text>
  
  {/* 审批标签（如果需要） */}
  {room.needApproval && (
    <View style={styles.approvalTag}>
      <Text style={styles.approvalTagText}>审核</Text>
    </View>
  )}
  
  {/* 状态标签（始终显示） */}
  <View style={room.status === 0 ? styles.statusTagEnabled : styles.statusTagDisabled}>
    <Text style={room.status === 0 ? styles.statusTagTextEnabled : styles.statusTagTextDisabled}>
      {room.status === 0 ? '开启' : '关闭'}
    </Text>
  </View>
</View>
```

### 2. 样式定义

#### 开启状态 (status === 0)

```typescript
statusTagEnabled: {
  backgroundColor: '#e6f4ff',     // 浅蓝色背景
  paddingHorizontal: rpx(12),
  paddingVertical: rpx(4),
  borderRadius: rpx(4),
  borderWidth: 1,
  borderColor: '#91caff',         // 中蓝色边框
},
statusTagTextEnabled: {
  fontSize: rpx(22),
  color: '#0958d9',               // 深蓝色文字
  fontWeight: '500',
},
```

**视觉效果**：与Element Plus的 `<el-tag type="success">` 蓝色标签一致

#### 关闭状态 (status !== 0)

```typescript
statusTagDisabled: {
  backgroundColor: '#f5f5f5',     // 浅灰色背景
  paddingHorizontal: rpx(12),
  paddingVertical: rpx(4),
  borderRadius: rpx(4),
  borderWidth: 1,
  borderColor: '#d9d9d9',         // 中灰色边框
},
statusTagTextDisabled: {
  fontSize: rpx(22),
  color: '#8c8c8c',               // 深灰色文字
  fontWeight: '500',
},
```

**视觉效果**：与Element Plus的 `<el-tag type="info">` 灰色标签一致

### 3. 标签排列顺序

会议室名称后的标签按以下顺序排列：

```
[会议室名称] [审批标签?] [状态标签]
     ↓           ↓         ↓
  必显示    条件显示    必显示
```

**示例**：
1. 普通开启会议室：`会议室A [开启]`
2. 需审批开启会议室：`审批会议室B [审核] [开启]`
3. 关闭会议室：`停用会议室C [关闭]`

## 与Web端对比

### Web端实现

```vue
<div class="room-head">
  <span class="room-name">
    {{ room.name }}
    <el-tag v-if="room.needApproval" type="warning" class="ml-2">审核</el-tag>
  </span>
  <span class="room-status">
    <dict-tag :type="DICT_TYPE.COMMON_STATUS" :value="room.status" />
  </span>
</div>
```

Web端使用 `<dict-tag>` 组件显示状态，自动根据 `COMMON_STATUS` 字典映射颜色。

### App端实现

App端自定义标签样式，直接在会议室名称后面显示，使其更紧凑：

```tsx
<View style={styles.roomNameWrapper}>
  <Text style={styles.roomName}>{room.name}</Text>
  {room.needApproval && <View style={styles.approvalTag}>...</View>}
  <View style={room.status === 0 ? styles.statusTagEnabled : styles.statusTagDisabled}>
    ...
  </View>
</View>
```

### 一致性对比

| 方面 | Web端 | App端 | 一致性 |
|------|------|------|--------|
| 颜色方案 | 蓝色/灰色（dict-tag） | 蓝色/灰色（自定义） | ✅ 一致 |
| 文字显示 | 开启/关闭 | 开启/关闭 | ✅ 一致 |
| 显示逻辑 | 根据status字段 | 根据status字段 | ✅ 一致 |
| 布局方式 | 分离（左右两侧） | 内联（名称后） | ⚠️ 不同 |

**注**：布局方式不同是为了适配移动端的紧凑布局需求。

## 数据流

```
Backend API
    ↓
{
  id: 1,
  name: "会议室A",
  status: 0,              ← 状态字段
  needApproval: false,
  ...
}
    ↓
MeetingRoomVO (TypeScript)
    ↓
React Component
    ↓
Conditional Rendering
    ↓
status === 0 ? "开启"(蓝色) : "关闭"(灰色)
```

## 测试场景

### 场景1：仅开启状态
- **数据**：`{ name: "会议室A", status: 0, needApproval: false }`
- **期望**：显示 `会议室A [开启]`，蓝色标签

### 场景2：开启 + 需审批
- **数据**：`{ name: "会议室B", status: 0, needApproval: true }`
- **期望**：显示 `会议室B [审核] [开启]`，橙色+蓝色标签

### 场景3：关闭状态
- **数据**：`{ name: "会议室C", status: 1, needApproval: false }`
- **期望**：显示 `会议室C [关闭]`，灰色标签

### 场景4：关闭 + 需审批
- **数据**：`{ name: "会议室D", status: 1, needApproval: true }`
- **期望**：显示 `会议室D [审核] [关闭]`，橙色+灰色标签

## 业务逻辑注意事项

1. **状态标签始终显示**：与审批标签不同，状态标签对所有会议室都会显示
2. **关闭状态不影响页面筛选**：在列表页面，关闭状态的会议室仍会显示（后端已过滤 `status=0` 的数据）
3. **颜色语义**：
   - 蓝色（开启）= 可用/正常
   - 灰色（关闭）= 不可用/禁用
   - 橙色（审核）= 需要审批流程

## 相关文件

- **UI组件**：`app/meeting/index.tsx`
- **API类型**：`src/services/meeting/room.ts`
- **变更记录**：`docs/CHANGES.md`
- **审批标签文档**：`docs/APPROVAL_TAG_APP.md`

## 后续扩展建议

如果未来需要支持更多状态值，建议：

1. 定义状态枚举常量：
```typescript
export enum MeetingRoomStatus {
  ENABLED = 0,   // 开启
  DISABLED = 1,  // 关闭
  // MAINTENANCE = 2, // 维护中（扩展）
}
```

2. 创建状态映射配置：
```typescript
const STATUS_CONFIG = {
  [MeetingRoomStatus.ENABLED]: {
    text: '开启',
    bgColor: '#e6f4ff',
    borderColor: '#91caff',
    textColor: '#0958d9',
  },
  [MeetingRoomStatus.DISABLED]: {
    text: '关闭',
    bgColor: '#f5f5f5',
    borderColor: '#d9d9d9',
    textColor: '#8c8c8c',
  },
};
```

3. 使用配置驱动渲染：
```tsx
const statusConfig = STATUS_CONFIG[room.status] || STATUS_CONFIG[MeetingRoomStatus.DISABLED];
<View style={{ backgroundColor: statusConfig.bgColor, ... }}>
  <Text style={{ color: statusConfig.textColor }}>
    {statusConfig.text}
  </Text>
</View>
```

这样可以更灵活地支持未来的状态扩展。
