# 鸿蒙 RNOH 开发环境检查清单

用于 **harmony-rnoh** 分支开发时自检。完成一项勾选一项。

## 阶段 0 决策（已定）

- [x] **RN 版本**：0.72.5（与 RNOH 生产推荐一致）
- [x] **分支**：main 保持 Expo + RN 0.81；鸿蒙适配在分支 `harmony-rnoh`
- [x] **仓库**：单仓多端，本仓新增 `harmony/`，与 ios/android 并列

## 开发机环境

- [ ] **DevEco Studio**：已安装并升级到支持 HarmonyOS NEXT / OpenHarmony 的版本
- [ ] **HarmonyOS SDK**：在 DevEco 中安装与 RNOH 文档一致的 API Level
- [ ] **Node.js**：18 LTS（与 RN 0.72 兼容）
- [ ] **环境变量**（Mac 写入 `~/.zshrc` 或 `~/.bash_profile`）：
  ```bash
  export RNOH_C_API_ARCH=1
  export HDC_SERVER_PORT=7035
  export PATH="$PATH:/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains"
  ```
- [ ] **OHPM**：能执行 `ohpm i`（随 DevEco 或单独安装）

## 首次使用前

- [ ] 本仓已提供 **harmony/ 最小骨架**（entry/src/main/cpp、ets/pages、resources/rawfile），便于 DevEco 打开目录；可先用 DevEco 打开 `harmony/` 确认结构。
- [ ] 从 RNOH 官方/社区获取 **RN 0.72 + Harmony 模板**，将其中完整 `harmony/` 复制到本仓**覆盖**当前占位（保留包名等改为 com.yudao.uiadmin.app），或按 [PLAN_A 阶段 1](PLAN_A_HARMONYOS_RNOH.md) 从零搭建。
- [ ] 在项目根目录执行 `npm run codegen`（需先执行 `./scripts/install-harmony-deps.sh` 并安装 RNOH 依赖，见 harmony/README.md）。
- [ ] 用 DevEco 打开 `harmony/`，配置签名后能成功构建 .hap。

## 参考

- [RNOH Gitee 文档要点](RNOH_GITEE_README.md)
- [ohos_react_native 环境搭建](https://gitee.com/openharmony-sig/ohos_react_native)（usage-docs 简介中的链接）
