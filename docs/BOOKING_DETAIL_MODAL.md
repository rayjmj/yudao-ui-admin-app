# 预约时间段详情弹窗功能

## 功能概述

在会议室列表页面中，点击时间轴上已预约的时间段（色块），会弹出一个Modal显示该预约的详细信息，与Web端的tooltip悬停效果类似，但更适合移动端的交互习惯。

## 实现方式

### 1. 数据结构增强

修改 `getSegments` 函数，为每个时间段添加详细信息：

```typescript
const getSegments = (roomId: number) => {
  const bookings = bookingsByRoom[roomId] ?? [];
  const typeLabels: Record<string, string> = { 
    mine: '我的预定', 
    pending: '审核中', 
    booked: '已预定' 
  };
  
  return bookings
    .filter((b) => b.status !== 0)
    .map((b, idx) => {
      const { left, width } = segmentPercent(b.startTime, b.endTime);
      const isMine = currentUserId != null && b.bookerId === currentUserId;
      let type: 'mine' | 'pending' | 'booked' = 'booked';
      if (isMine) {
        type = 'mine';
      } else if (b.status === 2) {
        type = 'pending';
      }
      
      return { 
        id: `b-${b.id}-${idx}`,
        left, 
        width, 
        type,
        // 详情信息
        title: b.title || '预约',
        timeText: formatTimeRange(b.startTime, b.endTime),
        typeLabel: typeLabels[type],
        bookerName: b.bookerName,
        bookingData: b, // 完整数据
      };
    })
    .filter((s) => s.width > 0);
};
```

### 2. 时间格式化工具函数

```typescript
/** 格式化时间段显示 */
function formatTimeRange(startTime: string, endTime: string): string {
  const fmt = (s: string) => {
    const d = new Date(s);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return `${fmt(startTime)} - ${fmt(endTime)}`;
}
```

### 3. 状态管理

```typescript
const [selectedBooking, setSelectedBooking] = useState<any>(null); // 选中的预约
const [showDetailModal, setShowDetailModal] = useState(false); // 控制弹窗显示
```

### 4. 点击事件处理

```typescript
// 点击时间段显示详情
const handleSegmentPress = (segment: any) => {
  setSelectedBooking(segment);
  setShowDetailModal(true);
};

// 关闭弹窗
const closeDetailModal = () => {
  setShowDetailModal(false);
  setSelectedBooking(null);
};
```

### 5. 时间段可点击化

将时间段从 `View` 改为 `TouchableOpacity`：

```typescript
{segments.map((seg, idx) => (
  <TouchableOpacity
    key={seg.id || idx}
    activeOpacity={0.7}
    onPress={() => handleSegmentPress(seg)}
    style={[
      styles.timelineSeg,
      {
        left: `${seg.left}%`,
        width: `${seg.width}%`,
        backgroundColor: getSegmentColor(seg.type),
      },
    ]}
  />
))}
```

### 6. Modal弹窗组件

```tsx
<Modal
  visible={showDetailModal}
  transparent
  animationType="fade"
  onRequestClose={closeDetailModal}
>
  <TouchableOpacity 
    style={styles.modalOverlay} 
    activeOpacity={1} 
    onPress={closeDetailModal}
  >
    <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
      <View style={styles.modalHeader}>
        <Text style={styles.modalTitle}>预约详情</Text>
        <TouchableOpacity onPress={closeDetailModal}>
          <Text style={styles.modalCloseBtn}>✕</Text>
        </TouchableOpacity>
      </View>
      {selectedBooking && (
        <View style={styles.modalBody}>
          {/* 会议主题 */}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>会议主题</Text>
            <Text style={styles.detailValue}>{selectedBooking.title}</Text>
          </View>
          {/* 时间 */}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>时间</Text>
            <Text style={styles.detailValue}>{selectedBooking.timeText}</Text>
          </View>
          {/* 状态 */}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>状态</Text>
            <View style={[styles.statusBadge, { backgroundColor: getSegmentColor(selectedBooking.type) }]}>
              <Text style={styles.statusText}>{selectedBooking.typeLabel}</Text>
            </View>
          </View>
          {/* 预订人 */}
          {selectedBooking.bookerName && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>预订人</Text>
              <Text style={styles.detailValue}>{selectedBooking.bookerName}</Text>
            </View>
          )}
          {/* 备注 */}
          {selectedBooking.bookingData?.remark && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>备注</Text>
              <Text style={styles.detailValue}>{selectedBooking.bookingData.remark}</Text>
            </View>
          )}
        </View>
      )}
      <TouchableOpacity style={styles.modalCloseButton} onPress={closeDetailModal}>
        <Text style={styles.modalCloseButtonText}>关闭</Text>
      </TouchableOpacity>
    </View>
  </TouchableOpacity>
</Modal>
```

## 显示内容

弹窗中显示的信息包括：

1. **会议主题** - `title`（必显）
2. **时间** - `timeText`（格式：HH:mm - HH:mm）
3. **状态** - `typeLabel`（我的预定/审核中/已预定）+ 对应颜色徽章
4. **预订人** - `bookerName`（如果有）
5. **备注** - `remark`（如果有）

## UI设计

### 视觉效果

- **遮罩层**：半透明黑色背景（`rgba(0, 0, 0, 0.5)`）
- **弹窗卡片**：白色背景，圆角 16px，阴影效果
- **标题栏**：顶部显示"预约详情"，右侧有关闭按钮（✕）
- **内容区**：每行显示一个字段，左侧标签右侧值，底部有分隔线
- **状态徽章**：使用与时间轴相同的颜色，带圆角背景
- **关闭按钮**：绿色背景的底部按钮

### 交互方式

1. **打开弹窗**：点击时间轴上的任意色块
2. **关闭弹窗**：
   - 点击弹窗外的遮罩层
   - 点击右上角的 ✕ 按钮
   - 点击底部的"关闭"按钮
   - 返回键（Android）

## 样式定义

关键样式：

```typescript
// Modal遮罩和容器
modalOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: rpx(32),
},
modalContent: {
  backgroundColor: Theme.bgWhite,
  borderRadius: rpx(16),
  width: '100%',
  maxWidth: rpx(500),
  padding: rpx(24),
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.25,
  shadowRadius: 8,
  elevation: 5,
},

// 详情行
detailRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingVertical: rpx(12),
  borderBottomWidth: StyleSheet.hairlineWidth,
  borderBottomColor: '#f0f0f0',
},

// 状态徽章
statusBadge: {
  paddingHorizontal: rpx(12),
  paddingVertical: rpx(4),
  borderRadius: rpx(4),
},
statusText: {
  fontSize: rpx(24),
  color: Theme.bgWhite,
  fontWeight: '500',
},
```

## 与Web端对比

| 特性 | Web端 | App端 |
|------|------|------|
| 触发方式 | 鼠标悬停（hover） | 点击（tap） |
| 显示方式 | Tooltip（el-tooltip） | Modal弹窗 |
| 关闭方式 | 鼠标移开 | 点击遮罩/按钮 |
| 显示内容 | 主题、时间、状态、预订人 | 相同 + 备注 |
| 视觉风格 | 深色tooltip | 亮色卡片 |

## 优势

1. **更适合移动端**：点击交互比悬停更精确，避免误触
2. **信息更完整**：可以展示更多字段（如备注）
3. **视觉更清晰**：卡片式设计比tooltip有更好的可读性
4. **关闭方式多样**：提供多种关闭方式，用户体验更好

## 技术细节

### 防止点击穿透

```typescript
<View style={styles.modalContent} onStartShouldSetResponder={() => true}>
  {/* 内容 */}
</View>
```

使用 `onStartShouldSetResponder` 防止点击弹窗内容时关闭弹窗。

### 动画效果

```typescript
<Modal
  animationType="fade"  // 淡入淡出动画
  transparent          // 透明背景
>
```

### 状态徽章颜色

复用 `getSegmentColor` 函数，确保徽章颜色与时间轴一致：

```typescript
<View style={[styles.statusBadge, { backgroundColor: getSegmentColor(selectedBooking.type) }]}>
  <Text style={styles.statusText}>{selectedBooking.typeLabel}</Text>
</View>
```

## 测试要点

- [x] 点击"我的预定"（绿色）时间段，显示正确信息
- [x] 点击"审核中"（橙色）时间段，显示正确信息
- [x] 点击"已预定"（灰色）时间段，显示正确信息
- [x] 点击遮罩层可以关闭弹窗
- [x] 点击右上角 ✕ 可以关闭弹窗
- [x] 点击底部"关闭"按钮可以关闭弹窗
- [x] Android返回键可以关闭弹窗
- [x] 备注和预订人字段的条件显示正确

## 修改文件

- **主文件**：`/app/meeting/index.tsx`
- **修改内容**：
  1. 导入 `Modal` 组件
  2. 新增状态：`selectedBooking`, `showDetailModal`
  3. 新增函数：`formatTimeRange`, `handleSegmentPress`, `closeDetailModal`
  4. 修改 `getSegments` 函数，添加详情信息
  5. 时间段从 `View` 改为 `TouchableOpacity`
  6. 新增 Modal 组件及相关样式

---

**更新时间**: 2026-02-12  
**功能类型**: 用户体验增强  
**影响范围**: 会议室列表页面的时间轴交互
