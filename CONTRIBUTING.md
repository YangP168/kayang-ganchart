# 贡献指南 | Contributing

感谢你考虑为 `kayang.ganchart.js` 贡献代码！以下指南将帮助你快速上手。

## 🐛 报告 Bug

1. 先搜索 [Issues](https://github.com/kayang/kayang-ganchart/issues) 确认是否已被报告
2. 创建一个新 Issue，使用 Bug 报告模板
3. 请提供：
   - 浏览器环境（版本）
   - 复现步骤
   - 期望行为和实际行为
   - 最小化可复现示例（建议使用 CodePen 或类似工具）

## 💡 功能建议

欢迎提交功能建议！请先搜索已有 Issues，然后新建 Feature Request 并描述：

- 使用场景
- 期望的 API 或行为
- 是否愿意参与实现

## 🔧 开发指南

### 环境要求

- 现代浏览器（Chrome / Firefox / Safari / Edge）
- 可选：`http-server` 或任意静态文件服务器

### 本地开发

```bash
# 使用任意 HTTP 服务器
npx http-server .
# 浏览器打开 http://localhost:8080/test_ganchart1.html
```

该项目**无编译步骤**，源码即发布版本，修改 JS 后刷新浏览器即可看到效果。

### 代码规范

- 遵循 ES5/ES6+ 兼容写法（UMD 封装）
- 使用 `'use strict';`
- 变量命名使用 camelCase
- 关键逻辑需添加中文/英文注释
- 保持现有代码风格一致

## 🔀 Pull Request 流程

1. Fork 本仓库
2. 创建功能分支：`git checkout -b feature/amazing-feature`
3. 提交修改：`git commit -m 'feat: Add amazing feature'`
4. 推送到分支：`git push origin feature/amazing-feature`
5. 提交 Pull Request

### Commit Message 规范

推荐使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

- `feat:` — 新功能
- `fix:` — Bug 修复
- `docs:` — 文档变更
- `style:` — 代码风格（不影响功能）
- `refactor:` — 重构
- `perf:` — 性能优化
- `test:` — 测试
- `chore:` — 构建/工具变更

## ✅ PR 合并条件

- 通过基础功能测试（打开示例页面验证）
- 代码风格与现有风格保持一致
- 如有新功能，需更新对应文档
- 如有 Breaking Change，需在 PR 描述中说明

## 📄 许可证

贡献代码即表示你同意你的贡献将在 [MIT License](LICENSE) 下发布。
