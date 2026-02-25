# 鸿蒙端平台抽象说明

鸿蒙分支中，对仅 iOS/Android 存在的原生或 Expo 能力，采用「平台扩展名」或「条件引用」避免在鸿蒙 bundle 中引用未适配模块。

## 方式一：平台扩展名

- 保留通用接口文件，如 `src/services/push.ts`（或仅导出类型）。
- 鸿蒙实现放在同目录 `push.harmony.ts`，导出同名接口。
- 在入口或统一桥接处根据 `Platform.OS === 'harmony'` 引用：
  - `require('./push.harmony')`（鸿蒙）
  - 否则 `require('./push')` 或原有逻辑。

## 方式二：条件引用

在单文件中分支：

```ts
import { Platform } from 'react-native';
const push = Platform.OS === 'harmony'
  ? require('./push.harmony')
  : require('./push');
```

## 已提供的鸿蒙占位

| 模块 | 文件 | 说明 |
|------|------|------|
| 推送 | src/services/push.harmony.ts | 与 push.ts 同接口，platform=harmony，可后续接华为/极光 |

## 依赖替换

原生/Expo 依赖的鸿蒙替代以 `package.harmony.json` 与 [PLAN_A 依赖替换表](PLAN_A_HARMONYOS_RNOH.md#六依赖替换表) 为准；使用前需执行 Codegen 并配置 harmony 工程。
