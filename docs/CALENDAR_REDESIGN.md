# 日历组件重新设计 - 左右滑动交互

## 🎯 设计目标

将日历从静态的周视图改为可左右滑动的动态日历，更符合移动端操作习惯。

---

## 📐 布局设计（与第一张图一致）

### 整体布局

```
┌─────────────────────────────────────────┐
│ ←  会议室                      我的预约  │  ← Header
├─────────────────────────────────────────┤
│         │                               │
│   2月    │  日  一  二  三  四  五  六   │  ← 日历
│ 2026年   │  8   9  10  12  13  14  15   │
│         │      ↑  滑动查看更多日期      │
├─────────────────────────────────────────┤
│ □可预约 □已预定 □审核中 □我的预定       │  ← 图例
├─────────────────────────────────────────┤
```

### 左右分栏

| 区域 | 宽度 | 内容 | 特点 |
|------|------|------|------|
| 左侧面板 | ~100rpx | 月份 + 年份 | 固定显示 |
| 右侧滑动区 | 剩余空间 | 星期 + 日期 | 可左右滑动 |

---

## ✨ 核心特性

### 1. 左右滑动
- ✅ 使用 `FlatList` 实现水平滚动
- ✅ 支持手势滑动查看前后日期
- ✅ 120天日期范围（前后各60天）
- ✅ 流畅的滚动动画

### 2. 自动定位
- ✅ 选中日期自动滚动到中间
- ✅ 初始打开时定位到今天
- ✅ 平滑的滚动过渡

### 3. 视觉设计
- ✅ 左侧：大号月份（36rpx深绿色）+ 小号年份（24rpx灰色）
- ✅ 右侧：星期（22rpx灰色）+ 日期（26rpx深色）
- ✅ 选中日期：深绿色圆形背景 + 白色文字
- ✅ 选中星期：深绿色文字

---

## 💻 实现细节

### 数据结构

```typescript
// 生成120天的日期数据
const allDates = useMemo(() => {
  const today = new Date();
  const dates = [];
  for (let i = -60; i <= 60; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    dates.push({
      date: d,
      dateStr: getDateStr(d),
      day: d.getDate(),
      weekday: WEEKDAYS[d.getDay()],
      isToday: ds === getTodayStr(),
    });
  }
  return dates;
}, []);
```

### 滚动组件

```tsx
<FlatList
  ref={flatListRef}
  data={allDates}
  horizontal                           // 水平滚动
  showsHorizontalScrollIndicator={false}  // 隐藏滚动条
  keyExtractor={(item) => item.dateStr}
  renderItem={renderDateItem}
  getItemLayout={(data, index) => ({
    length: rpx(52),                   // 每项宽度
    offset: rpx(52) * index,           // 位置偏移
    index,
  })}
  initialScrollIndex={selectedIndex}   // 初始位置
  snapToInterval={rpx(52)}             // 对齐间隔
  decelerationRate="fast"              // 快速减速
/>
```

### 自动滚动

```typescript
// 当选中日期改变时，滚动到对应位置
useEffect(() => {
  if (selectedIndex >= 0 && flatListRef.current) {
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({
        index: selectedIndex,
        animated: true,
        viewPosition: 0.5,  // 居中显示
      });
    }, 100);
  }
}, [selectedIndex]);
```

---

## 🎨 样式规范

### 左侧月份面板

```typescript
monthYearPanel: {
  width: rpx(100),
  paddingLeft: rpx(20),
  justifyContent: 'center',
  alignItems: 'flex-start',
}

monthTextLarge: {
  fontSize: rpx(36),       // 大号字体
  fontWeight: '600',
  color: MEETING_TEAL,     // 深绿色
  lineHeight: rpx(42),
}

yearTextLarge: {
  fontSize: rpx(24),
  color: '#64748b',        // 灰色
  marginTop: rpx(4),
}
```

### 右侧日期列

```typescript
dateColumn: {
  width: rpx(52),          // 每个日期列宽度
  alignItems: 'center',
  paddingVertical: rpx(4),
}

dayCell: {
  width: rpx(40),
  height: rpx(40),
  borderRadius: rpx(20),   // 圆形
  justifyContent: 'center',
  alignItems: 'center',
}

dayCellSelected: {
  backgroundColor: MEETING_TEAL,  // 深绿色背景
}
```

---

## 📱 移动端优化

### 滑动性能
- ✅ 使用 `getItemLayout` 优化性能
- ✅ 使用 `snapToInterval` 实现吸附效果
- ✅ 快速减速率提升手感

### 触摸区域
- ✅ 每个日期列宽度52rpx，足够触摸
- ✅ 日期圆圈40rpx，视觉清晰

### 用户体验
- ✅ 左右滑动符合移动端习惯
- ✅ 选中日期自动居中
- ✅ 月份年份固定显示，不会滚动出视野
- ✅ 流畅的动画过渡

---

## 🆚 对比旧版本

### 旧版本（静态周视图）
```
┌─────────────────────────────┐
│     ←  2月 2026年  →         │
│   日 一 二 三 四 五 六       │
│   8  9  10 12 13 14 15      │
└─────────────────────────────┘
```
❌ 需要点击箭头切换
❌ 只显示7天
❌ 不符合移动端习惯

### 新版本（左右滑动）
```
┌─────────────────────────────┐
│  2月   │ 日 一 二 三 四 五 六│
│ 2026年 │ 8  9  10 12 13 14 15│
│        │  ← 左右滑动 →       │
└─────────────────────────────┘
```
✅ 手势滑动
✅ 显示120天
✅ 符合移动端习惯
✅ 与第一张图布局一致

---

## 🎯 与第一张图的对比

### 完全一致的部分
- ✅ 左侧月份年份固定显示
- ✅ 右侧日期可滑动
- ✅ 月份用深绿色显示（与主题色一致）
- ✅ 年份用灰色小字显示
- ✅ 选中日期有圆形背景
- ✅ 星期在日期上方

### 移动端增强
- ✅ 支持左右手势滑动
- ✅ 自动吸附到日期列
- ✅ 选中日期自动居中
- ✅ 流畅的动画效果

---

## 🧪 测试要点

### 功能测试
- [ ] 左右滑动日历正常
- [ ] 点击日期可以选中
- [ ] 选中日期自动滚动到中间
- [ ] 月份年份随选中日期更新
- [ ] 切换日期后会议室数据刷新

### 视觉测试
- [ ] 左侧月份年份显示正确
- [ ] 右侧日期对齐整齐
- [ ] 选中日期圆形背景显示正常
- [ ] 颜色与第一张图一致
- [ ] 与Web端第一张图布局一致

### 交互测试
- [ ] 滑动流畅无卡顿
- [ ] 点击响应灵敏
- [ ] 自动定位准确
- [ ] 滚动吸附效果好

---

## 🚀 技术实现

### FlatList优化

```typescript
<FlatList
  getItemLayout={(data, index) => ({
    length: rpx(52),
    offset: rpx(52) * index,
    index,
  })}
  // ↑ 预计算布局，提升性能
  
  initialScrollIndex={selectedIndex}
  // ↑ 初始定位
  
  snapToInterval={rpx(52)}
  decelerationRate="fast"
  // ↑ 吸附效果
/>
```

### 错误处理

```typescript
onScrollToIndexFailed={(info) => {
  // 如果滚动失败，延迟重试
  setTimeout(() => {
    flatListRef.current?.scrollToIndex({
      index: info.index,
      animated: false,
    });
  }, 100);
}}
```

---

## 📚 参考资料

- React Native FlatList：https://reactnative.dev/docs/flatlist
- 水平滚动优化：https://reactnative.dev/docs/optimizing-flatlist-configuration
- 第一张图参考：用户提供的设计图

---

## 🎉 完成情况

### 已实现
- ✅ 左右分栏布局
- ✅ 左右滑动交互
- ✅ 自动定位功能
- ✅ 与第一张图一致的视觉设计
- ✅ 移动端优化

### 测试状态
- ✅ 代码已完成
- ⏳ 等待用户体验测试
- ⏳ 等待性能验证

---

## 💡 使用技巧

1. **快速跳转到今天**：点击已选中的日期可回到今天
2. **查看更多日期**：左右滑动查看前后60天
3. **精准选择**：点击任意日期快速选中
4. **自动居中**：选中的日期会自动滚动到屏幕中央

---

## 📞 后续优化

### 性能优化
- [ ] 虚拟化渲染（已使用FlatList实现）
- [ ] 懒加载远端日期
- [ ] 优化重渲染次数

### 功能增强
- [ ] 长按日期显示详情
- [ ] 双击回到今天
- [ ] 显示节假日标记
- [ ] 显示有预订的日期标记

### 用户体验
- [ ] 添加滑动提示
- [ ] 月份切换动画
- [ ] 触觉反馈
- [ ] 日期范围限制（如只能查看未来3个月）
