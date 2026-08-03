
<p align="center">
  <img src="https://img.shields.io/badge/version-1.1.0.1-blue" alt="Version 1.1.0.1"/>
  <img src="https://img.shields.io/badge/license-MIT-green" alt="License MIT"/>
  <img src="https://img.shields.io/badge/UMD-ready-orange" alt="UMD"/>
  <img src="https://img.shields.io/badge/vanilla--js-no%20deps-brightgreen" alt="No Dependencies"/>
</p>

<h1 align="center">🎯 kayang.ganchart.js</h1>
<p align="center">
  <strong>纯 JavaScript 甘特图插件 · 轻量 · 无框架依赖 · 双模式 · 高可定制</strong>
  <br>
  <em>Pure JavaScript Gantt Chart Plugin — Lightweight, Framework-Free, Dual-Mode, Highly Customizable</em>
</p>

---

## 📖 简介 | Introduction

`kayang.ganchart.js` 是一个基于原生 JavaScript 的甘特图插件，UMD 封装，**无任何外部 UI 框架依赖**。支持 **Event（事件）** 和 **Task（任务）** 两种工作模式，适用于考勤记录、项目管理、计划排期等场景。

- **📦 零依赖** — 纯原生 JS + CSS，无需 jQuery、React、Vue 等
- **🌐 跨框架** — UMD 封装，可在任何前端项目中使用
- **📐 双模式** — 同时支持事件展示和任务管理
- **📄 导出 PDF** — 大页面分段导出，支持高清缩放
- **🌍 国际化** — 完整中文/英文 locale 支持，可扩展
- **🎨 可定制** — 颜色、类型、字段、权限均可配置

---

## ✨ 功能特性 | Features

### 🗂️ 双模式设计

| 模式 | 说明 | 适用场景 |
|------|------|----------|
| **`event`** | 一个项目行可包含多个独立任务条，通过右键菜单增删 | 考勤记录、事件日志 |
| **`task`** | 一个项目行仅一个任务条，支持树形父子结构、前置依赖 | 项目计划、进度管理 |

### ✅ Task 模式特性

- 🌲 **多层任务管理** — 树形结构，支持汇总任务（子任务自动聚合起止时间）
- 🔗 **前置依赖连线** — 支持 FS / FF / SS / SF 四种依赖类型，带 ∆ 延时标签
- 🏁 **里程碑** — 菱形标记，`end = start`
- 📊 **进度条** — 百分比进度可视化
- 👤 **负责人管理** — 分配人下拉选择
- ⏱️ **非工作时间跳过** — `skipTime` 配置，自动跳过夜间/假日
- 🔄 **并行任务** — `enableParallel` 支持分类并行
- 🚫 **重叠检测** — `allowOverlap` 控制是否允许时间重叠
- 📏 **行拖拽排序** — 拖拽调整任务顺序
- 🎯 **时间吸附** — 拖拽时自动吸附到配置的时间网格

### 📅 Event 模式特性

- 🎫 **每行多条** — 同一项目行可放置多个独立事件条
- 🎨 **独立配色** — 每个事件可独立设置 `bgColor`
- 🖱️ **右键增删** — 通过右键菜单管理事件项
- 📝 **自定义字段** — 可配置任意数量的数据列

### 🛠️ 通用功能

| 功能 | 说明 |
|------|------|
| 📐 **多视图** | 日视图 / 周视图 / 月视图 / 年视图 |
| 🔍 **缩放** | 小 / 中 / 大 / 特大 四级缩放 |
| 📄 **导出 PDF** | 懒加载 html2canvas + jsPDF，高清分段导出 |
| 💾 **保存/另存** | 导出 JSON 数据格式 |
| 📂 **打开** | 导入 JSON 文件，自动识别数据格式 |
| 🔄 **刷新** | 重新渲染，保留滚动位置 |
| 📌 **今天按钮** | 一键跳转到今天 |
| 🎨 **节假日/调休** | 周末色带、节假日、调休上班/工作日放假标注 |
| 🖱️ **拖拽/缩放** | 任务条拖拽移动 + 端点缩放 |
| 🔧 **回调钩子** | `onTaskClick`、`onItemAdd`、`onItemEdit`、`onSave`、`onCreateNewProject` 等 |

---

## 🚀 快速开始 | Quick Start

### 浏览器引入

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <script src="kayang.ganchart.js"></script>
  <link href="kayang.ganchart.css" type="text/css" rel="stylesheet">
</head>
<body>
  <div id="gantt" style="height:600px;"></div>
  <script>
    const chart = new ganChart('gantt', {
      type: 'task',
      timeView: 'day',
      title: { show: true, text: '我的项目' },
      task: {
        showProgress: true,
        series: [
          { type: 'A', title: '设计', bgColor: '#3498db' },
          { type: 'B', title: '开发', bgColor: '#2ecc71' },
          { type: 'C', title: '测试', bgColor: '#e67e22' }
        ]
      }
    }, items);
  </script>
</body>
</html>
```

### 通过 npm（即将发布）

```bash
npm install kayang-ganchart
```

```javascript
import 'kayang-ganchart/kayang.ganchart.css';
const { ganChart } = require('kayang-ganchart');
// 或 import { ganChart } from 'kayang-ganchart';
```

---

## 📋 数据格式 | Data Format

### Event 模式（考勤/事件）

```javascript
const items = [
  {
    id: 1,
    name: '张三',
    data: [
      { id: 11, text: '请假', start: '2026-02-25 12:00', end: '2026-02-27 23:59', progress: 30, type: 'A', category: 'X' },
      { id: 12, text: '迟到', start: '2026-03-04 08:30', end: '2026-03-04 08:30', progress: 100, type: 'B', category: 'Y' }
    ]
  },
  { id: 2, name: '李四', data: [ /* ... */ ] }
];
```

### Task 模式（项目管理）

```javascript
// 树形结构（推荐）
const items = {
  itemId: 0,
  itemName: '软件开发项目',
  startDate: '2026-05-01',
  endDate: '2026-12-31',
  items: [
    {
      itemId: 1,
      itemName: '需求阶段',
      startDate: '2026-05-01',
      endDate: '2026-06-15',
      items: [
        { itemId: 11, itemName: '需求调研', startDate: '2026-05-01', endDate: '2026-05-15' },
        { itemId: 12, itemName: '需求评审', startDate: '2026-05-16', endDate: '2026-05-20' }
      ]
    }
    // ...
  ]
};

// 扁平结构（也可用）
const flatItems = [
  { id: '1', xid: '0', name: '需求阶段', start: '2026-05-01', end: '2026-06-15', type: '_S', summary: '1', level: '1' },
  { id: '11', xid: '1', name: '需求调研', start: '2026-05-01', end: '2026-05-15', type: 'A', summary: '0', level: '2', data: [{ taskId: '1', type: 'FS', lag: { days: 0, hours: 0, minutes: 0 } }] }
];
```

---

## ⚙️ 配置选项 | Configuration

### 全局选项

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `type` | `string` | `'event'` | 模式：`'event'` / `'task'` |
| `timeView` | `string` | `'day'` | 初始视图：`'day'` / `'week'` / `'month'` / `'year'` |
| `zoomView` | `number` | `0` | 缩放级别：`-1`(小) / `0`(中) / `1`(大) / `2`(特大) |
| `readOnly` | `boolean` | `false` | 只读模式 |
| `title` | `object` | — | 标题配置（文本、保存/导出/打开按钮显隐） |
| `legend` | `object` | — | 图例配置 |
| `specialDays` | `object` | — | 节假日、调休上班日、工作日调休假 |
| `colors` | `object` | — | 颜色主题覆盖 |
| `locale` | `object` | — | 本地化文本（完整中英文支持） |

### Task 选项 (`options.task`)

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `showName` | `boolean` | `true` | 显示任务名称 |
| `showAssignee` | `boolean` | `false` | 显示负责人 |
| `showType` | `boolean` | `false` | 显示类型 |
| `showTip` | `boolean` | `true` | 显示悬浮提示 |
| `showProgress` | `boolean` | `true` | 显示进度条 |
| `minInterval` | `number` | `30` | 时间网格最小间隔（分钟），自动对齐 15 分钟 |
| `markInterval` | `number` | `120` | 时间刻度标记间隔（分钟），自动对齐 60 分钟 |
| `allowOverlap` | `boolean` | `false` | 允许任务条重叠 |
| `enableParallel` | `boolean` | `false` | 启用并行分类 |
| `showLag` | `boolean` | `true` | 显示依赖延时标签 |
| `canAdd` | `boolean` | `true` | 允许添加任务 |
| `canEdit` | `boolean` | `true` | 允许编辑任务 |
| `canDelete` | `boolean` | `true` | 允许删除任务 |
| `skipTime` | `object` | — | 非工作时间跳过配置 |
| `series` | `array` | `[]` | 任务类型定义（颜色、可拖拽等） |
| `assignees` | `array` | `[]` | 负责人列表 |

### 回调钩子

| 回调 | 参数 | 说明 |
|------|------|------|
| `onItemClick` | `{ itemId, row, data[] }` | 点击项目行时触发 |
| `onTaskClick` | `{ itemId, taskId, row, type, status, start, end, data[] }` | 点击任务条时触发 |
| `onItemAdd` | `items[]` | 右键新增事件（event 模式） |
| `onItemEdit` | `task` | 右键编辑事件（设 `task.cancel=true` 中止） |
| `onSave` | `items[]` | 点击"保存"按钮时触发 |
| `onCreateNewProject` | `{ projectTypeId, startDate, endDate, desc }` | 新建项目计划 |

---

## 📚 API 参考 | API Reference

### 公共方法

| 方法 | 说明 |
|------|------|
| `constructor(containerId, options, items?)` | 创建甘特图实例 |
| `loadData(items)` | 加载/重新加载数据 |
| `getData(changed?)` | 获取数据，`changed=true` 仅返回有变动的项 |
| `saveData()` | 从 DOM 读取数据并同步到 `this.items` / `this.tree` |
| `exportData()` | 获取树形结构数据 |
| `render()` | 全量渲染 |
| `refresh()` | 保存数据 → 重新渲染 |
| `exportPdf()` | 导出为 PDF（懒加载 html2canvas + jsPDF） |
| `saveFile()` | 另存为 JSON 文件 |
| `destroy()` | 销毁实例，释放所有资源 |

### 工具方法 (`ganChart.Utils`)

| 方法 | 说明 |
|------|------|
| `Utils.getPositionFromDate(date, startDate, pixelsPerDay)` | 日期 → 像素位置 |
| `Utils.getDateFromPosition(x, startDate, pixelsPerDay)` | 像素位置 → 日期 |
| `Utils.dateTruncate(date, unit)` | 日期截断（年/月/周/日/小时） |
| `Utils.dateTruncateEnd(date, unit)` | 日期截断并置为末尾 |
| `Utils.addDays(date, days)` | 日期加减天数 |
| `Utils.formatDate(date)` | 格式化为 `YYYY-MM-DD` |
| `Utils.formatFullDate(date)` | 格式化为完整 ISO 日期 |
| `Utils.formatDisplay(date)` | 格式化为显示用日期 |
| `Utils.formatTimeHHmm(date)` | 格式化为 `HH:mm` |
| `Utils.setToEndOfDay(date)` | 置为当天 23:59:59.999 |
| `Utils.loadScript(src)` | 动态加载外部脚本（Promise） |

### 任务条数据字段

| 字段 | 说明 |
|------|------|
| `id` | 唯一标识 |
| `text` / `name` | 任务名称 |
| `start` | 开始时间 |
| `end` | 结束时间 |
| `type` | 类型（对应 `series[].type`） |
| `progress` | 进度百分比 (0-100) |
| `bgColor` | 背景色（可选，覆盖 series 颜色） |
| `category` | 分类（并行模式用） |
| `milestone` | 是否里程碑（task 模式） |
| `assignee` | 负责人（task 模式） |
| `desc` | 说明 |
| `dependencies` | 前置依赖（task 模式） |

### 状态码

| 状态 | 含义 |
|------|------|
| `0` | 正常 / 未修改 |
| `1` | 已修改 |
| `2` | 新增 |
| `9` | 标记删除 |

---

## 🖥️ 浏览器兼容性 | Browser Support

| Chrome | Firefox | Safari | Edge | IE |
|--------|---------|--------|------|----|
| ✅ | ✅ | ✅ | ✅ | ❌ |

> ⚠️ 目前**不支持触摸屏**操作。

---

## 📦 项目文件 | Project Files

```
kayang.ganchart/
├── kayang.ganchart.js          # 主脚本（~4700 行，UMD 封装）
├── kayang.ganchart.css         # 样式表
├── kayang.ganchart.html        # 技术文档（架构详解）
├── test_ganchart1.html         # 示例：Event 模式（考勤）
├── test_ganchart2.html         # 示例：Task 模式（项目管理）
├── html2canvas.min.js          # 依赖：截图（PDF 导出用）
├── jspdf.umd.min.js            # 依赖：PDF 生成
├── README.md                   # 本文件
└── LICENSE                     # 许可证
```

---

## 🔧 开发指南 | Development Guide

### 本地运行

```bash
# 直接使用浏览器打开示例文件
# 或使用任意 HTTP 服务器
npx http-server .
# 访问 http://localhost:8080/test_ganchart1.html
```

### 构建/发布

该项目无编译步骤，源码即发行物。如要发布到 npm：

```bash
npm publish
```

---

## 🤝 贡献指南 | Contributing

欢迎贡献代码、提交 Issue 或改进文档！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交修改 (`git commit -m 'Add amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 提交 Pull Request

---

## 📄 许可证 | License

本项目采用 **MIT License** 开源。

```
MIT License

Copyright (c) 2026 Kayang.YangP

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## � 致谢 | Credits

本项目使用了以下优秀的开源库，特此致谢：

| 库名称 | 许可证 | 用途 |
|--------|--------|------|
| [html2canvas](https://html2canvas.hertzen.com/) | MIT | 将甘特图 DOM 转换为 Canvas，用于 PDF 导出 |
| [jsPDF](https://github.com/parallax/jsPDF) | MIT | 客户端生成 PDF 文件，支持分段高清导出 |

> **html2canvas** — Copyright (c) 2022 Niklas von Hertzen. Released under MIT License.
>
> **jsPDF** — Copyright (c) 2010-2021 James Hall. Released under MIT License.

---

## 📬 联系 | Contact

- **作者**：Kayang.YangP
- **版本**：v1.1.0.1
- **构建日期**：2026-03-20
- **仓库**：[https://github.com/YangP168/kayang-ganchart](https://github.com/YangP168/kayang-ganchart)
- **技术文档**：详见 `kayang.ganchart.html`

---

<p align="center">
  ⭐ 如果这个项目对你有帮助，请点个 Star！<br>
  <em>If this project helps you, please give it a Star!</em>
</p>
