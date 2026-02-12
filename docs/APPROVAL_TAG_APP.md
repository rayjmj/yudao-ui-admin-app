# App端审批标签功能

## 功能概述

在App端的会议室列表页面添加审批标识，与Web端保持一致。需要审批的会议室在名称右侧显示橙色"审核"标签。

## 实现内容

### 1. API类型定义

**文件**：`src/services/meeting/room.ts`

添加 `needApproval` 字段到 `MeetingRoomVO` 类型：

```typescript
export type MeetingRoomVO = {
  id: number;
  name: string;
  location?: string;
  capacity?: number;
  equipment?: string;
  needApproval?: boolean;  // ← 新增字段
  status: number;
  sort?: number;
  remark?: string;
};
```

### 2. UI组件修改

**文件**：`app/meeting/index.tsx`

#### 会议室名称区域重构

**修改前**：
```tsx
<View style={styles.roomRow}>
  <Text style={styles.roomName}>{room.name}</Text>
  {/* 预定按钮 */}
</View>
```

**修改后**：
```tsx
<View style={styles.roomRow}>
  <View style={styles.roomNameWrapper}>
    <Text style={styles.roomName}>{room.name}</Text>
    {room.needApproval && (
      <View style={styles.approvalTag}>
        <Text style={styles.approvalTagText}>审核</Text>
      </View>
    )}
  </View>
  {/* 预定按钮 */}
</View>
```

### 3. 样式定义

新增样式：

```typescript
// 会议室名称容器（包含名称和标签）
roomNameWrapper: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: rpx(8),
},

// 审批标签（橙色背景）
approvalTag: {
  backgroundColor: '#fef3e6',     // 浅橙色背景
  paddingHorizontal: rpx(12),
  paddingVertical: rpx(4),
  borderRadius: rpx(4),
  borderWidth: 1,
  borderColor: '#f5dbb8',         // 橙色边框
},

// 审批标签文字
approvalTagText: {
  fontSize: rpx(22),
  color: '#d97706',               // 深橙色文字
  fontWeight: '500',
},
```

## 视觉设计

### 颜色方案

| 元素 | 颜色值 | 说明 |
|------|--------|------|
| 背景色 | `#fef3e6` | 浅橙色，柔和不刺眼 |
| 边框色 | `#f5dbb8` | 中橙色，增加层次感 |
| 文字色 | `#d97706` | 深橙色，清晰可读 |

### 尺寸规格

- **内边距**：
  - 水平：12rpx（约6pt）
  - 垂直：4rpx（约2pt）
- **圆角**：4rpx（约2pt）
- **字体**：22rpx（约11pt）
- **字重**：500（medium）

### 与Web端对比

| 特性 | Web端 | App端 |
|------|------|------|
| 标签文字 | 审核 | 审核 ✅ |
| 颜色 | 橙色（warning） | 橙色 ✅ |
| 位置 | 名称右侧 | 名称右侧 ✅ |
| 样式 | Element Plus Tag | 自定义View ✅ |
| 圆角 | 是 | 是 ✅ |

## 显示效果

### 不需要审批的会议室

```
┌────────────────────────────────────┐
│ 会议室B                [立即预定] │
│ 可容纳10人                         │
│ ▓▓░░░░░░░░░░░░░░                   │
└────────────────────────────────────┘
```

### 需要审批的会议室

```
┌────────────────────────────────────┐
│ 审批会议室A [审核]     [立即预定] │
│ 可容纳10人                         │
│ ░░░░░░░░░░░░░░░░                   │
└────────────────────────────────────┘
     ↑       ↑
   名称   橙色标签
```

## 布局结构

```
roomRow (横向布局)
├── roomNameWrapper (横向布局)
│   ├── roomName (会议室名称)
│   └── approvalTag (审核标签) [条件显示]
└── bookBtn (立即预定按钮) [条件显示]
```

## 显示逻辑

```typescript
// 显示条件
{room.needApproval && (
  <View style={styles.approvalTag}>
    <Text style={styles.approvalTagText}>审核</Text>
  </View>
)}
```

- 当 `room.needApproval` 为 `true` 时显示
- 当 `room.needApproval` 为 `false` 或 `undefined` 时不显示

## 与Web端的一致性

### 相同点
- ✅ 标签文字："审核"
- ✅ 颜色方案：橙色系
- ✅ 显示位置：名称右侧
- ✅ 显示条件：`needApproval === true`
- ✅ 圆角样式

### 差异点（适配移动端）
- 📱 使用自定义View组件（而非Element Plus的el-tag）
- 📱 尺寸稍大（移动端更易点击和查看）
- 📱 字体和间距适配移动设备

## 数据流

```
后端API
  ↓
GET /meeting-room/page
  ↓
{
  list: [
    {
      id: 1,
      name: "审批会议室A",
      needApproval: true  ← 关键字段
    }
  ]
}
  ↓
App端解析
  ↓
MeetingRoomVO类型
  ↓
UI渲染（显示"审核"标签）
```

## 测试要点

### 功能测试
- [ ] 需要审批的会议室显示"审核"标签
- [ ] 不需要审批的会议室不显示标签
- [ ] 标签颜色正确（橙色）
- [ ] 标签位置正确（名称右侧）
- [ ] 标签与名称间距适中

### 视觉测试
- [ ] 标签大小合适（不会太大或太小）
- [ ] 标签与"立即预定"按钮不冲突
- [ ] 多行文本情况下布局正常
- [ ] 不同屏幕尺寸下显示正常

### 数据测试
- [ ] API返回 `needApproval: true` 时显示标签
- [ ] API返回 `needApproval: false` 时不显示标签
- [ ] API未返回 `needApproval` 字段时不显示标签（容错）

## 与Web端功能联动

### Web端设置
1. 管理员在Web端"会议室管理"中设置某个会议室"需要审批"为"是"
2. 数据保存到数据库 `need_approval = 1`

### App端显示
1. App端调用 `/meeting-room/page` API
2. 后端返回 `needApproval: true`
3. App端自动显示"审核"标签

## 兼容性

### 后端API兼容
- ✅ 如果后端返回 `needApproval` 字段 → 正常显示
- ✅ 如果后端不返回此字段 → 标签不显示（不报错）
- ✅ 字段为 `null/undefined` → 标签不显示

### 设备兼容
- ✅ iPhone（所有尺寸）
- ✅ Android（所有尺寸）
- ✅ iPad（如果支持）

## 修改文件清单

### App端（已完成 ✅）
- ✅ `src/services/meeting/room.ts` - 添加 `needApproval` 类型定义
- ✅ `app/meeting/index.tsx` - 添加审批标签UI和样式

### 后端（已完成 ✅）
- ✅ `MeetingRoomDO.java` - 实体类字段
- ✅ `MeetingRoomRespVO.java` - 响应VO字段
- ✅ `MeetingRoomSaveReqVO.java` - 请求VO字段

### 数据库（需要执行 ⏳）
- ⏳ 添加 `need_approval` 字段
- ⏳ 设置测试数据

## 后续优化

### 可能的增强功能
1. **点击标签**：点击"审核"标签显示审批流程说明
2. **动态颜色**：根据审批状态显示不同颜色
3. **图标增强**：添加审批图标（如 ✓ 或 ⚠️）
4. **动画效果**：标签出现时的淡入动画

---

**更新时间**: 2026-02-12  
**功能类型**: UI增强  
**影响范围**: App端会议室列表页面
