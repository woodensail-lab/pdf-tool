# 任务清单

垂直切片，按依赖排序。每个任务完成即可独立验证。

### [x] 1. 布局核心：字宽表 + `layout.ts`
- **文件**：`scripts/gen-font-widths.mjs`（新增）、`src/engines/fonts/helvetica-widths.ts`（生成）、`src/engines/ops/layout.ts`（新增）、`src/engines/ops/layout.test.ts`（新增）
- **做**：类型（`Overlay` / `Placement` / `TileOptions` / `Renderable` / `DrawOp` / `PageGeometry`）；`layoutPage()` 输出用户空间指令；`displayToUser` / `userToDisplay` 四支旋转；`tileOrigins()`；`pageNumberLabel()`；`rotatedOrigin()` 从旧 watermark 引擎搬入。
- **验证**：`vitest run src/engines/ops/layout.test.ts`——四支旋转往返、平铺覆盖与边界裁剪、页码标签（全部页 / 第 3–8 页 + 起始 1 / `n-of-total`）、对齐偏移、字宽表与 pdf-lib 逐字符比对。
- **实施备注**：① 字宽表按「逐字 advance 之和」对齐，因为 pdf-lib 的 `widthOfTextAtSize(整串)` 把 AFM kerning 算进去了，而 `drawText` 走单个 Tj、实际渲染不带字距调整。② 页码总数取「序列最后一号」（`起始页 + 页数 − 1`）：D10 说「N = 被编号页数」，但起始页不为 1 时两者会打架（3–8 页、起始 3 会变成 `3/6`），取最后一号才能同时满足 D9 与 D10，起始 1 时与 D10 完全一致。

### [x] 2. 打通 `annotate`：协议 + Worker + 客户端，删掉旧四条 op
- **文件**：`src/engines/ops/annotate.ts`、`annotate.test.ts`（新增）、`protocol.ts`、`workers/write.worker.ts`、`write-client.ts`（修改）、`src/engines/ops/{watermark,page-numbers,sign}.ts` 与各自测试（删除）
- **做**：`annotate(bytes, { pages, overlay, image }, onProgress?)` 逐页调用 `layoutPage` 并绘制；协议换成单条 `annotate`；`collectBuffers` 转移 `[buffer, image?]`；每页上报进度。
- **验证**：`annotate.test.ts` 造 2 页文档（含一页 `/Rotate 90`）→ 标注 → 重载断言页数不变、字节变大、不抛错；`pnpm typecheck` 确认旧导出已无引用。
- **实施备注**：删除 `watermark.ts` / `page-numbers.ts` / `sign.ts` / `stamp.test.ts`。三个工具同步改成临时映射到 `annotate`（表单不变），保证每个任务结束时 typecheck 都是绿的；任务 7–9 再换成编辑器。

### [x] 3. 预览基座：按容器宽度渲染当前页
- **文件**：`src/engines/render.ts`（修改）、`src/components/preview/page-canvas.tsx`（新增）
- **做**：`renderPageForEdit(key, data, page, maxWidth)` 返回 `{ url, widthPt, heightPt, rotate }`（显示尺寸）并按宽度档缓存；`PageCanvas` 用 `ResizeObserver`（150ms 防抖）重渲染，暴露 `px ↔ pt` 换算与页面内容区尺寸。
- **验证**：`pnpm build` 通过；在 `/t/sign` 临时挂载，手动确认换页与改窗口宽度时图片正确刷新、尺寸标注正确。

### [x] 4. 单元素拖拽层：拖动 / 等比缩放 / 旋转 / 吸附 / 方向键
- **文件**：`src/components/preview/overlay-layer.tsx`、`src/components/preview/geometry.ts`、`geometry.test.ts`（新增）
- **做**：`setPointerCapture` 拖动；右下角等比缩放手柄；旋转手柄（Shift 吸附 15°）；方向键 1pt / Shift 10pt；吸附页心线与 24pt 安全边距、阈值 6px、Alt 关闭；元素中心 clamp 在页内；角标显示角度与尺寸。几何运算抽成纯函数。
- **验证**：`vitest run geometry.test.ts`（吸附判定、clamp、px↔pt、旋转角归一化）；手动鼠标 + iPhone Safari 各拖一次。
- **实施备注**：只做一个右下角缩放手柄（等比缩放，四个角等效），避免小元素上多个 44px 热区互相打架；平铺水印没有包围盒，拖动只平移相位、不吸附。

### [x] 5. 页条与页范围
- **文件**：`src/components/preview/page-strip.tsx`（新增）
- **做**：横向滚动缩略图条，复用 `renderThumbnail`；点击切页；角上勾选做多选；「全部页 / 当前页 / 自定义」三态；页范围变化时把 0 基页索引数组交出去。
- **验证**：手动——100 页文档横向滚动不卡、多选后导出只影响选中页；页范围为空时导出禁用。

### [x] 6. 编辑外壳：把预览、拖拽层、面板拼起来
- **文件**：`src/components/preview/editor-shell.tsx`（新增）
- **做**：上「预览 + 拖拽层」、中「页条」、下「控件面板插槽」；统一处理 `busy`、`error`、`DownloadBar`、换文件时保留参数 / 重置页范围（D17）。
- **验证**：手动——面板极简占位时三个工具都能出图；换文件后参数保留、页范围归「全部」。

### [x] 7. 页码工具迁到新编辑器
- **文件**：`src/tools/page-numbers/index.tsx`（重写）、`src/tools/registry.tsx`（文案）
- **做**：模型 `{ kind:'single', render:'page-number', placement }`；面板 = 格式、起始页码、字号、颜色、透明度；默认底边居中距底 16pt；导出调 `annotate`。
- **验证**：手动——拖到任意位置导出后与预览一致；8 页文档只编 3–8 页且起始 1 时显示 1…6 与「1 / 6」。

### [x] 8. 水印工具迁到新编辑器
- **文件**：`src/tools/watermark/index.tsx`（重写）
- **做**：模型 `{ kind:'tiled' }`；面板 = 文字、字号、角度、透明度、水平/垂直间距、颜色；拉丁走矢量、含中文走 PNG 平铺；拖动调整相位并吸附页心；旧「角度 3 档 / 字号 4 档」删除。
- **验证**：手动——45° / 字号 36 / 透明度 18% 导出后图案密度与预览一致；中文水印平铺且不丢字；200 页文档导出耗时可接受。

### [x] 9. 签名工具迁到新编辑器
- **文件**：`src/tools/sign/index.tsx`（重写）
- **做**：模型 `{ kind:'single', render:'image' }`；面板 = 签名板 / 上传图片、宽度、旋转；默认右下角距边 40pt、宽度 120pt；未签名禁用导出。
- **验证**：手动——手写签名拖到页中、缩放到 0.5×、旋转 15° 后导出与预览对位；上传印章 PNG 同样对位。

### [x] 10. 收尾：文案、冒烟测试与全量验证
- **文件**：`src/app/app.test.tsx`（修改）、`src/tools/registry.tsx`、`README.md` 结构段（修改）
- **做**：三个工具的 summary 改成「实时预览 + 拖动调整」口径；冒烟断言跟随新 DOM；`GLOSSARY.md` 已更新无需重复。
- **验证**：`pnpm typecheck && pnpm lint && pnpm test && pnpm build` 全绿（86 条用例通过）；手工清单待真机执行。