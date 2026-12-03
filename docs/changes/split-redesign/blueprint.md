# 拆分工具重设计

来源：`docs/decisions/2026-12-03-split-redesign.md`（决策 D1–D12）。

## 方案概述

拆分页改为两个模式：**按页数**（每份 N 页，纯表单）与**自定义**（缩略图上点剪刀设置切点）。两种模式共用一条「切点集合 → 分段」的纯函数链路；执行前实时列出产出清单，多份打包 ZIP 并支持逐份下载。

## 技术方案决策

- **D8**：`splitPdf(bytes, cuts, baseName, onProgress?)`，协议 `split { buffer, cuts, baseName }`；删除 `ranges.ts`。
- **切点唯一真值**：`src/engines/ops/segments.ts` 提供 `toSegments` / `cutsForEveryPages` / `fileNameFor`，UI 与引擎共用，保证预览与产出完全一致。
- **D3**：`PageGrid` 增加切点模式（`cuts` + `onToggleCut`），缩略图懒加载抽成 `useThumbnail`，选择与切点两种瓦片共用一个组件。
- **取消**：`useSinglePdf` 新增 `cancel()`，终止写入 Worker 并立刻收起忙碌状态（原先取消后按钮会一直卡住）。
- 拆分任务的进度由 `splitPdf` 每写完一份上报，进度条不再停在 0%。

## 受影响文件

| 文件 | 改动 |
| --- | --- |
| `src/engines/ops/segments.ts` | 新增：切点 → 分段、每份页数 → 切点、文件名 |
| `src/engines/ops/split.ts` | 改成收切点集合，并上报进度 |
| `src/engines/ops/ranges.ts` | 删除 |
| `src/engines/ops/split.test.ts` | 重写为切点语义的 15 条用例 |
| `src/engines/protocol.ts` | `ranges` → `cuts` |
| `src/workers/write.worker.ts` | 透传切点与进度 |
| `src/components/page-grid.tsx` | 切点瓦片模式 + `useThumbnail` |
| `src/components/use-single-pdf.ts` | 新增 `cancel` |
| `src/tools/split/index.tsx` | 重写：两模式、产出清单、ZIP + 逐份下载 |
| `src/tools/registry.tsx` | 文案更新 |
| `src/lib/errors.ts` | `BAD_RANGE` 默认文案去掉页码范围语法 |

## 验证

- `tsc -b`、`eslint src`、`vitest run`（50 条）、`vite build` 全部通过。
- 待人工验证：100+ 页文档在移动端的缩略图表现；跨行分段的视觉可读性。