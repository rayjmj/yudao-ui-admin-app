# 鸿蒙应用构建与上架检查清单（阶段 5）

## 5.1 构建

- [ ] **Metro bundle**：可选用 `scripts/build-harmony-hap.sh` 生成离线 bundle（若 RNOH 工程需要）
- [ ] **harmony/ 工程**：从 RNOH 模板复制或从零搭建完整，DevEco 可打开
- [ ] **Codegen**：已执行 `npm run codegen`，generated 与 PackageProvider 已配置
- [ ] **Hvigor 构建**：在 DevEco 中执行构建，产出 .hap
- [ ] **CI（可选）**：将 .hap 构建步骤接入 GitHub Actions 等，打鸿蒙专用产物

## 5.2 签名与市场

- [ ] **华为开发者联盟**：已创建应用，获取鸿蒙应用签名与 profile
- [ ] **DevEco 签名**：在工程中配置签名与 build-type（debug/release）
- [ ] **release .hap**：可安装到真机并正常运行
- [ ] **应用市场材料**：应用说明、截图、隐私政策等符合华为/鸿蒙应用市场要求
- [ ] **提审**：按市场流程提交审核

## 参考

- [PLAN_A 阶段 5](PLAN_A_HARMONYOS_RNOH.md#八阶段-5构建签名与发布流水线第-1718-周)
- [华为鸿蒙应用发布](https://developer.harmonyos.com/)
