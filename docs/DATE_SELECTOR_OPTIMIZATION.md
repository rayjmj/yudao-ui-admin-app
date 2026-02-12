# 日期选择器自适应优化

## 优化目标

用户需求：
1. **当前屏显示一周**：7天完整展示
2. **日期铺满屏幕**：充分利用可用宽度
3. **间距统一**：与会议室组件保持一致（`rpx(24)`）
4. **保留滑动功能**：仍可查看前后180天

## 技术实现

### 1. 动态宽度计算

使用 `Dimensions` API 动态计算每个日期列的宽度：

```typescript
// 获取屏幕宽度
const screenWidth = Dimensions.get('window').width;

// 计算可用宽度
const monthPanelWidth = rpx(120);        // 左侧月份面板
const horizontalPadding = rpx(24) * 2;   // 左右padding各24
const availableWidth = screenWidth - monthPanelWidth - horizontalPadding;

// 7天平分可用宽度
const dateColumnWidth = availableWidth / 7;
```

### 2. 响应式布局

每个日期列使用动态计算的宽度：

```tsx
<Pressable
  style={[styles.dateColumn, { width: dateColumnWidth }]}
>
  {/* 日期内容 */}
</Pressable>
```

### 3. 分页滚动

配置 `FlatList` 实现分页效果：

```typescript
<FlatList
  // 每个item的宽度
  getItemLayout={(data, index) => ({
    length: dateColumnWidth,
    offset: dateColumnWidth * index,
    index,
  })}
  // 每次滚动7天（一周）
  snapToInterval={dateColumnWidth * 7}
  snapToAlignment="start"
  pagingEnabled={false}
/>
```

### 4. 统一间距

与会议室组件保持一致：

```typescript
// 日期选择器
dateScrollContent: {
  paddingHorizontal: rpx(24),
},

// 会议室列表
bodyContent: {
  padding: rpx(24),
  paddingBottom: rpx(40),
},
```

## 布局计算示例

以 iPhone 14 Pro (393pt 宽度) 为例：

```
屏幕宽度: 393pt × 2 = 786rpx

月份面板: 120rpx
左padding: 24rpx
右padding: 24rpx
-----------------------
可用宽度: 786 - 120 - 48 = 618rpx

每个日期列: 618 ÷ 7 ≈ 88.3rpx
```

## 滚动行为

### 初始位置
- 初始滚动到今天所在的索引 (180天后)
- 今天所在周完整显示在屏幕上

### 滑动切换
- **向左滑**：显示上一周（前7天）
- **向右滑**：显示下一周（后7天）
- **snapToInterval**：确保每次滚动恰好7天

### 可滚动范围
- **前**：180天（约6个月）
- **后**：180天（约6个月）
- **总共**：361天（约1年）

## 视觉效果

### 日期显示
- **星期**：`fontSize: rpx(24)`, 灰色
- **日期数字**：`fontSize: rpx(30)`, 深色
- **选中状态**：绿色圆圈背景，白色文字
- **过去日期**：浅灰色

### 圆圈大小
- 直径：`rpx(48)` (24rpx radius)
- 随日期列宽度自适应

### 间距
- 列内上下padding：`rpx(8)`
- 列间无额外间距（紧密排列）
- 左右外边距：各 `rpx(24)`

## 响应式设计

### 不同屏幕尺寸

| 设备 | 宽度(pt) | rpx宽度 | 可用宽度 | 每列宽度 |
|------|---------|---------|---------|---------|
| iPhone SE | 375 | 750 | 606 | 86.6 |
| iPhone 14 | 390 | 780 | 636 | 90.9 |
| iPhone 14 Pro Max | 430 | 860 | 716 | 102.3 |
| iPad Mini | 744 | 1488 | 1344 | 192.0 |

所有设备都能完美铺满，无需固定宽度。

## 对比：修改前后

### 修改前
- ❌ 日期列固定宽度 `rpx(52)` 或 `rpx(84)`
- ❌ 屏幕两侧有空白或日期被截断
- ❌ 每次滚动1天，难以定位到完整一周
- ❌ 间距不统一

### 修改后
- ✅ 日期列动态宽度，完美铺满
- ✅ 充分利用可用空间
- ✅ 每次滚动7天，快速切换周
- ✅ 间距与会议室组件统一

## 用户交互

### 选择日期
1. 当前屏显示完整一周（周一到周日）
2. 点击任意日期选中
3. 选中后数据自动加载

### 切换周
1. 向左滑动 → 查看上周
2. 向右滑动 → 查看下周
3. 快速滑动 → 可连续切换多周

### 查看历史/未来
- 可查看前180天的历史预约
- 可预订后180天的会议室

## 代码改动总结

### 新增
- `Dimensions` 导入
- `dateColumnWidth` 动态计算
- 内联样式：`{ width: dateColumnWidth }`

### 修改
- `getItemLayout`: 使用 `dateColumnWidth`
- `snapToInterval`: `dateColumnWidth * 7`
- `dateScrollContent.paddingHorizontal`: `rpx(24)`
- `dateColumn`: 移除固定宽度
- 字体大小微调以适应动态宽度

### 保留
- 前后180天的日期生成
- 滑动切换功能
- 年月动态显示
- 过去日期样式

## 性能考虑

- ✅ `getItemLayout` 优化：FlatList 无需测量item高度
- ✅ 分页滚动：减少渲染压力
- ✅ 动态宽度：仅计算一次，不影响性能
- ✅ `useMemo`: 日期列表缓存

## 测试要点

- [ ] 不同设备屏幕宽度下，7天完整显示
- [ ] 左右间距与会议室组件对齐
- [ ] 滑动切换周的流畅度
- [ ] 初始定位到今天所在周
- [ ] 选中日期后数据正确加载
- [ ] 前后180天可正常访问

---

**更新时间**: 2026-02-12  
**优化类型**: 响应式布局 + 分页滚动  
**影响范围**: 会议室列表页面的日期选择器
