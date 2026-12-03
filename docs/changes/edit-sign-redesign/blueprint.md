# 编辑与签署重设计

来源：`docs/decisions/2026-12-03-edit-sign-redesign.md`（决策 D1–D21）。侦察结论见同目录 `research.md`。

## 方案概述

三个工具（添加水印、添加页码、手写签名）从「选下拉框 → 点执行 → 猜结果」改成「选完文件即见当前页、直接拖动与微调、导出的就是看到的」。核心是一条共享的布局链路：**布局模型 → `layout.ts` → 绘制指令**，预览画布与写入 Worker 画的是同一串指令；三个工具只是同一套编辑器配了三份模型与控件。旧的四条 op、三个引擎及其测试全部删除，换成一条 `annotate`。

## 技术方案决策

- **同源锚定在「导出语义」上**（D4/D13）：`layout.ts` 输出**用户空间**（PDF 原生：原点左下、y 向上、未旋转）的绘制指令；预览把这些指令转到显示空间再画。方向反过来会让预览的像素成为事实标准，旋转页立刻错位。
- **D13 的实现细化**：绘制指令由 Worker 逐页调用 `layoutPage` 现算，而不是主线程为每一页序列化后传过去。200 页 × 每页数十条指令的 payload 不划算；两侧调用同一个纯函数，同源性质不变。主线程只为当前页调用。
- **坐标模型**（D11）：位置存「对齐方式 + 距该边的 pt 偏移」（`h: left|center|right`、`v: top|center|bottom`、`dxPt`、`dyPt`），字号存 pt。混合尺寸文档里物理距离与字号都不变。本轮不暴露对齐控件，对齐方式由各工具的默认值决定，拖动只改偏移；`h=center` 时偏移相对页心。
- **旋转页**：模型存在显示空间（用户看到的那一面），`layoutPage` 按每页的 `/Rotate` 转到用户空间。四支换算固定为：
  - `rot=0`：`(x_u, y_u) = (x_d, H − y_d)`
  - `rot=90`：`(x_u, y_u) = (y_d, x_d)`
  - `rot=180`：`(x_u, y_u) = (W − x_d, y_d)`
  - `rot=270`：`(x_u, y_u) = (H − y_d, W − x_d)`
  
  显示尺寸在 90/270 时是 `(H, W)`。绘制角度同样换算：`userAngle = displayAngle + rotate`。这四条公式是纯函数，必须有单测。
- **字宽表**（D4）：`scripts/gen-font-widths.mjs` 从 pdf-lib 的 `widthOfTextAtSize` 采样 Helvetica / HelveticaBold 在 WinAnsi 0x20–0xFF 上每 em 的宽度（整数 /1000），生成 `src/engines/fonts/helvetica-widths.ts`。配一条比对测试：逐字符、逐字体与 pdf-lib 度量相等。生成脚本保留在 `scripts/`，不进构建。
- **页码用独立渲染类型**，不做 `${n}` 模板替换：水印文字是用户输入，模板替换会让用户输入里的 `{n}` 被悄悄吃掉。
- **中文水印走图片，且走平铺**：现在中文水印是「页面中央贴一枚」，改为与拉丁水印同一套平铺几何（文字先渲染成 PNG 再按行按列贴）。这是**行为变更**，理由是本工具的定义就是平铺水印，D5 只区分了矢量/位图，没区分排版。术语表「文字水印 / 图片水印」的定义不受影响。
- **交互用原生 Pointer Events**，不引入拖拽库：只有一个元素、拖/缩/转三种手势，引库反而不如 150 行自写可控；`setPointerCapture` 保证拖出容器不丢事件。
- **状态用组件内 `useState`**，与现有 13 个工具一致，不引入 store、不做草稿持久化。

## 实现决策

### 改什么

**共享布局（新增）**
- `src/engines/ops/layout.ts`：类型（`Overlay` / `Placement` / `TileOptions` / `Renderable` / `DrawOp` / `PageGeometry`）、`layoutPage()`、`pageNumberLabel()`、`displayToUser()` / `userToDisplay()`、`tileOrigins()`。全纯函数，零依赖。
- `src/engines/ops/annotate.ts`：`annotate(bytes, { pages, overlay }, onProgress?)`。加载文档 → 对每个目标页取 `getSize()` 与 `getRotation()` → `layoutPage` → 用 pdf-lib 逐条画（文本 `drawText`，图片 `embedPng` + `drawImage`）→ 保存。每页上报一次进度。

**协议与 Worker（改）**
- `protocol.ts`：删 `text-watermark` / `image-watermark` / `page-numbers` / `stamp-image`，加 `annotate { buffer, pages, overlay, image?, baseName }`。
- `write.worker.ts`：对应分支换成一次 `annotate` 调用。
- `write-client.ts`：`collectBuffers` 的 `annotate` 分支转移 `[buffer, image?]`。

**预览（新增）**
- `render.ts` 加 `renderPageForEdit(key, data, page, maxWidth)`：返回 `{ url, widthPt, heightPt, rotate }`，`widthPt/heightPt` 是**显示尺寸**（`getViewport({scale:1})`），按「key:page:宽度档」缓存 data URL。
- `components/preview/page-canvas.tsx`：容器 + `<img>` + 覆盖层，尺寸变化用 `ResizeObserver`（150ms 防抖）重渲染；对外暴露「px ↔ pt」换算。
- `components/preview/overlay-layer.tsx`：单元素的拖动 / 拖角等比缩放 / 旋转手柄 / 方向键 / 吸附。只认 `focusable` 的矩形，不关心里面画的是文字还是图片（工具用 children 传视觉）。
- `components/preview/page-strip.tsx`：底部横向缩略图条，复用 `renderThumbnail`；点击切页，角上勾选按钮做页范围多选（与「删除页面」的勾选语义一致）。
- `components/preview/editor-shell.tsx`：把「预览 + 页条 + 控件面板插槽」拼起来，三个工具各传自己的面板。

**三个工具（重写）**
- `tools/watermark/index.tsx`：模型 = `{ kind:'tiled', render: text|image, tile }`；面板 = 文字、字号、角度、透明度、间距、颜色；中文自动切 PNG。
- `tools/page-numbers/index.tsx`：模型 = `{ kind:'single', render: page-number, placement }`；面板 = 格式、起始页码、字号、颜色、透明度。
- `tools/sign/index.tsx`：模型 = `{ kind:'single', render: image, placement }`；面板 = 签名板 / 上传图片、宽度、旋转；未签名时禁用导出。
- 三者共用：页范围、吸附、方向键、换文件保留参数（D17）、导出后保留编辑。

**删除**
- `src/engines/ops/watermark.ts`、`page-numbers.ts`、`sign.ts` 及对应测试文件；`rotatedOrigin` 的职责并入 `layout.ts`（平铺旋转仍需它，逻辑搬过去）。
- `tools/watermark`、`tools/page-numbers`、`tools/sign` 里的 `<select>` 枚举常量。

### 不改什么

`PageGrid`、`useSinglePdf`、`FileDrop`、`DownloadBar`、`Progress`、`signature-pad`、其余 10 个工具、`limits.ts`、`errors.ts`。不做多元素、骑缝章、缩放控件、撤销栈、中文页码、批量多文件（D19）。

### 边界条件

1. **旋转页 0/90/180/270**：换算表逐支单测；导出后用 pdf.js 或肉眼核对元素落在预期角落。
2. **混合页尺寸**（A4 + A3 夹页）：pt 偏移与 pt 字号在两种页上物理一致；页心对齐的页码在 A3 上仍居中。
3. **页范围为空**：禁用导出按钮，不弹错。
4. **空水印文字 / 未签名**：禁用导出。
5. **元素拖出页面**：把元素中心 clamp 在页内（允许边缘出血，不允许整块跑到页外）。
6. **大文档**：只渲染当前页；切页时旧渲染可丢弃；进度条按页上报。
7. **窄容器（移动端）**：预览按容器宽度缩放，元素手柄用固定屏幕尺寸（≥44px 热区），不随页面缩放。
8. **加密 PDF**：沿用 `inspect` 的既有失败文案，不新增处理。
9. **中文水印平铺**：PNG 按 `fontSize × 2` 渲染后平铺，步进取 `图宽 + gap`。

### 验证方式

- `pnpm typecheck`、`pnpm lint`、`pnpm test`（新增 `layout.test.ts` 与 `annotate.test.ts`）、`pnpm build`。
- `layout.test.ts`：坐标四支旋转、平铺单元数与边界、页码标签（部分页 + 起始页）、对齐与偏移、字宽表与 pdf-lib 逐字符比对。
- `annotate.test.ts`：用 pdf-lib 造 2 页文档 → 标注 → 重新加载，断言页数不变、内容长度增大、旋转页不抛错。
- 手工清单：真实扫描件（带 `/Rotate 90`）、混合尺寸文档、iPhone Safari 拖动、导出后与预览对位。

## 受影响文件

| 文件 | 改动 |
| --- | --- |
| `src/engines/ops/layout.ts` | 新增（布局模型 + 绘制指令 + 坐标换算） |
| `src/engines/ops/layout.test.ts` | 新增 |
| `src/engines/ops/annotate.ts` | 新增（pdf-lib 绘制） |
| `src/engines/ops/annotate.test.ts` | 新增 |
| `src/engines/fonts/helvetica-widths.ts` | 新增（生成产物） |
| `scripts/gen-font-widths.mjs` | 新增（一次性生成脚本） |
| `src/engines/ops/watermark.ts` | 删除 |
| `src/engines/ops/page-numbers.ts` | 删除 |
| `src/engines/ops/sign.ts` | 删除 |
| `src/engines/ops/watermark.test.ts` | 删除 |
| `src/engines/ops/page-numbers.test.ts` | 删除 |
| `src/engines/protocol.ts` | 修改（四条 op → `annotate`） |
| `src/workers/write.worker.ts` | 修改 |
| `src/engines/write-client.ts` | 修改（buffer 转移） |
| `src/engines/render.ts` | 修改（`renderPageForEdit`） |
| `src/components/preview/page-canvas.tsx` | 新增 |
| `src/components/preview/overlay-layer.tsx` | 新增 |
| `src/components/preview/page-strip.tsx` | 新增 |
| `src/components/preview/editor-shell.tsx` | 新增 |
| `src/tools/watermark/index.tsx` | 重写 |
| `src/tools/page-numbers/index.tsx` | 重写 |
| `src/tools/sign/index.tsx` | 重写 |
| `src/tools/registry.tsx` | 修改（三条 summary 文案） |
| `src/app/app.test.tsx` | 修改（冒烟断言跟随新 UI） |
| `GLOSSARY.md` | 已更新（D20） |

## 风险点

- **像素级对位未验证**：`renderPageForEdit` 的显示尺寸取自 pdf.js viewport，绘制用 pdf-lib 的 MediaBox + `/Rotate`。两者对 `MediaBox` 非零原点的页面（`[x0 y0 x1 y1]` 且 x0/y0 ≠ 0）处理可能不一致，需要在 `layoutPage` 里减去原点偏移；真实文件上要拿带 CropBox 的样本验一遍。
- **字宽表的采样面**：只采样 WinAnsi，若有人给水印输入 WinAnsi 之外的字符（如中文），本就该走图片路径，但混合文本（中文+英文）现在会整体转 PNG，字号与间距的默认值需要按图片路径单独给。
- **触控仲裁**：`touch-action: none` 加在元素上会让页面无法滚动，加在容器上会吞掉整页滚动。要在真机上确定作用范围，可能返工。
- **平铺性能**：A4 上字号 24、间距紧凑时每页可能上百条绘制指令，200 页就是数万次 `drawText`，导出会明显变慢。若实测超时，退路是拉丁水印也改 PNG 平铺（与中文一致），代价是不可选中。

## 实现后的修订

计划落地后使用者又提了三条要求，均已实施，此处同步以免 review 时对不上：

1. **吸附整体删除**（原 D15）。`pageLines` / `snapDelta` / `anchorsOf` / `rotatedExtent` 与相关测试全部移除，`Alt` 关闭吸附与 `Shift` 吸附 15° 一并删掉。
2. **缩放以中心为基点**：新增 `keepCenter(placement, page, oldSize, newSize)`，改宽度时重解偏移，中心不动。
3. **预览几何用显示空间**：`renderPageForEdit` 只回吐 pdf.js 的显示宽高，`PageCanvas` 以 `rotate: 0` 构造几何；页面旋转已经烘焙在宽高里。
