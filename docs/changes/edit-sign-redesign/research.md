# 侦察结论：编辑与签署重设计

范围：`src/tools/{watermark,page-numbers,sign}`、`src/engines/ops/{watermark,page-numbers,sign}.ts`、`src/engines/{render,protocol,write-client}.ts`、`src/workers/write.worker.ts`、`src/components/{page-grid,use-single-pdf,signature-pad}.tsx`。

## 现状

- 三个工具都是表单：所有参数走 `<select>`，没有任何页面渲染。签名只有 3 个预设位置 + 首/末页 + 3 档大小；水印固定整页平铺、无位置参数；页码 3 个预设位置、边距由 `fontSize × 1.6` 推导。
- 引擎参数是「枚举 + 百分比常数」，没有坐标系层面的东西，因此无法支持拖动。
- `render.ts` 已有 `renderPageImage`（任意 scale 渲染整页）、`renderThumbnail`（按 key:page 缓存 data URL）、`releasePdf`（释放）。没有「按容器宽度渲染当前页」的函数，也没有页尺寸（pt）的出口。
- `PageGrid` 是按屏懒渲染的缩略图瓦片，支持选择/切点/只读三种模式，**不改动**；新增的页范围缩略图条是横向滚动 + 多选，与之形态不同，另起组件。
- Worker 是 module worker，可直接 import 纯函数模块。

## 关键发现（影响方案的事实）

1. **页面旋转是真的坑**：`@cantoo/pdf-lib` 的 `page.getSize()` 返回未旋转的 MediaBox（探测：595.28 × 841.89 配 `rotation.angle = 90`），绘制坐标也在未旋转空间；pdf.js 的 viewport 输出的是**已经旋转过**的显示尺寸。扫描件带 `/Rotate 90` 很常见，不做转换会让元素整体错位 90°。
2. **文本度量**：`HelveticaBold` 的 `CONFIDENTIAL` @36pt = 267.98pt；`Helvetica` 的 `1 / 10` @10pt = 25.02pt。字宽是 AFM 固定数据，可以离线生成小表。
3. `loadPdf` 没配 `standardFontDataUrl`，预览里标准字体（Helvetica）目前用系统字体兜底——预览与导出的字形差异是既有事实，D4 已接受。
4. 现有工具换文件时只清结果、保留参数（`handleFiles` 只 `setResult(null)`），D17 与之一致。
5. 现有测试 40 条，全部在引擎层与首页/工具页冒烟；没有 canvas 或 DOM 布局相关的测试基础设施（jsdom 无真实布局）。

## 与方案相关的假设

- `annotate` 在 Worker 内逐页调用 `layoutPage`，而不是主线程序列化全部绘制指令：200 页 × 每页数十条指令的 payload 不划算，而共享同一纯函数即可保证同源。
- 签名图片统一经 `imageFileToPng` 转 PNG（已有），Worker 只需 `embedPng`。
- 页范围默认「全部页」，由 UI 解析成 0 基页索引数组后交给 Worker。