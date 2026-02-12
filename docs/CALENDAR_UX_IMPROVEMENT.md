# 日历组件 UX 改进

## 改进内容

### 1. 过去日期显示为浅灰色

- **实现方式**：在生成日期列表时，为每个日期添加 `isPast` 标识（通过对比 `dateStr < todayStr`）
- **视觉效果**：
  - 过去日期的星期和数字字体颜色设置为 `#cbd5e1`（浅灰色）
  - 选中状态仍然使用主题色（绿色背景 + 白色文字）
  - 今天和未来日期保持原有深色显示
- **样式代码**：
  ```typescript
  weekdayPast: {
    color: '#cbd5e1',
  },
  dayNumPast: {
    color: '#cbd5e1',
  }
  ```

### 2. 过去日期隐藏"立即预定"按钮

- **实现方式**：
  - 添加 `isPastDate` 计算属性，判断当前选中日期是否为过去
  - 在渲染会议室列表时，通过 `{!isPastDate && (...)}` 条件渲染按钮
- **用户体验**：
  - 选中今天或未来日期：显示"立即预定"按钮
  - 选中过去日期：隐藏"立即预定"按钮（无法预定过去的时间）
  - 保持时间轴显示，方便查看历史预订记录

### 3. 滑动日期时年月动态变化

- **实现方式**：
  - 新增 `visibleDate` 状态，用于跟踪当前视口中心的日期
  - 监听 `FlatList` 的 `onViewableItemsChanged` 事件
  - 取可见项的中间项作为当前视口中心日期
  - `monthYear` 计算基于 `visibleDate` 而非 `selectedDate`
- **用户体验**：
  - 左右滑动日期列表时，左侧的年月会实时更新
  - 点击日期时，年月立即切换到对应月份
  - 提供更直观的日期导航体验

## 技术细节

### 日期判断逻辑

```typescript
// 获取今天日期字符串（YYYY-MM-DD）
const todayStr = getTodayStr();

// 在生成日期列表时判断
isPast: ds < todayStr, // 字符串比较即可（格式统一）

// 判断选中日期是否为过去
const isPastDate = useMemo(() => {
  return selectedDate < todayStr;
}, [selectedDate, todayStr]);
```

### 视口监听配置

```typescript
// 监听可见项变化
const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
  if (viewableItems.length > 0) {
    const middleIndex = Math.floor(viewableItems.length / 2);
    const middleItem = viewableItems[middleIndex];
    if (middleItem?.item?.dateStr) {
      setVisibleDate(middleItem.item.dateStr);
    }
  }
}).current;

// 可见性配置
const viewabilityConfig = useRef({
  itemVisiblePercentThreshold: 50, // 50%可见时触发
}).current;
```

### 日期渲染逻辑

```typescript
const renderDateItem = ({ item }: { item: typeof allDates[0] }) => {
  const isSelected = item.dateStr === selectedDate;
  const isPast = item.isPast;
  
  return (
    <Pressable onPress={() => onSelectDate(item.dateStr)}>
      <Text style={[
        styles.weekdayText, 
        isSelected && styles.weekdaySelected,
        isPast && !isSelected && styles.weekdayPast // 过去且未选中时显示浅灰色
      ]}>
        {item.weekday}
      </Text>
      <View style={[styles.dayCell, isSelected && styles.dayCellSelected]}>
        <Text style={[
          styles.dayNum, 
          isSelected && styles.dayNumSelected,
          isPast && !isSelected && styles.dayNumPast
        ]}>
          {item.day}
        </Text>
      </View>
    </Pressable>
  );
};
```

## 测试建议

1. **过去日期样式**：滑动到今天之前的日期，确认颜色为浅灰色
2. **按钮隐藏**：点击过去日期，确认"立即预定"按钮消失
3. **年月切换**：
   - 左右滑动日期列表，观察左侧年月是否实时更新
   - 快速滑动跨越多个月份，测试切换是否流畅
   - 点击不同月份的日期，验证年月立即更新

## 边界情况处理

- ✅ 选中过去日期后，仍然可以查看当天的预订记录
- ✅ 过去日期被选中时，保持正常的选中样式（绿色背景）
- ✅ 年月切换只影响显示，不影响数据加载（数据加载基于 `selectedDate`）
- ✅ 初始加载时，年月显示为今天的年月

## 文件修改

- **主文件**：`/app/meeting/index.tsx`
- **修改内容**：
  1. 新增 `visibleDate` 状态
  2. 新增 `isPast` 和 `isPastDate` 判断逻辑
  3. 新增 `onViewableItemsChanged` 和 `viewabilityConfig`
  4. 更新日期渲染函数，添加过去日期样式
  5. 更新会议室列表渲染，条件显示"立即预定"按钮
  6. 新增 `weekdayPast` 和 `dayNumPast` 样式定义

---

**更新时间**: 2026-02-12  
**影响范围**: 会议室列表页面的日期选择和预订功能
