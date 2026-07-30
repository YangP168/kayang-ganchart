# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-03-20

### Added

- Task 模式：多层树形任务管理，支持汇总任务自动聚合起止时间
- Task 模式：前置依赖连线（FS / FF / SS / SF），带 ∆ 延时标签
- Task 模式：里程碑菱形标记（end = start）
- Task 模式：百分比进度条可视化
- Task 模式：负责人管理（分配人下拉选择）
- Task 模式：`skipTime` 跳过非工作时间（夜间/假日）
- Task 模式：`enableParallel` 分类并行任务支持
- Task 模式：`allowOverlap` 重叠检测控制
- Task 模式：行拖拽排序
- Task 模式：拖拽时间吸附到配置的网格
- Event 模式：每行多个独立事件条
- Event 模式：独立 `bgColor` 配色
- Event 模式：右键菜单增删事件项
- Event 模式：可配置任意数量的自定义数据列
- 多视图：日视图 / 周视图 / 月视图 / 年视图
- 四级缩放：小 / 中 / 大 / 特大
- PDF 导出：基于 html2canvas + jsPDF 的分段高清导出
- 保存 / 另存为 JSON
- 打开 JSON 文件自动识别数据格式
- 刷新时保留滚动位置
- 今天按钮：一键跳转到当天
- 节假日 / 调休标注：周末色带、调休上班、工作日放假
- 任务条拖拽移动 + 端点缩放
- 回调钩子：`onTaskClick`、`onItemAdd`、`onItemEdit`、`onSave`、`onCreateNewProject` 等
- 国际化：完整中文 / 英文 locale 支持

### Changed

- 初始版本发布

---

## [1.0.0] — 2026-01-15

### Added

- 项目初始版本
- 基础甘特图渲染引擎
- 事件模式基础功能
