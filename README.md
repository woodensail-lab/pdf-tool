# PDF 工作台

一个纯前端的在线 PDF 工具站：文件在浏览器内解析、处理、下载，不上传服务器。13 个工具，覆盖合并、拆分、页面操作、格式转换、水印页码签名与加解密。

## 工具

| 分组 | 工具 |
| --- | --- |
| 组织页面 | 合并、拆分、删除页面、提取页面、旋转页面 |
| 转换格式 | 图片转 PDF、PDF 转图片、压缩 PDF |
| 编辑与签署 | 添加水印、添加页码、手写签名 |
| 加密与解密 | 加密 PDF（AES-256）、解密 PDF |

## 技术栈

| 用途 | 选型 | 说明 |
| --- | --- | --- |
| 构建 | Vite 8 + React 19 + TypeScript 6 | TS 停在 6.x：typescript-eslint 尚不支持 7.x |
| 样式 | Tailwind CSS 4（`@tailwindcss/vite`，CSS-first） | 不建 `tailwind.config.js` |
| 路由 | react-router 8（history 路由） | `/` 分组工具网格，`/t/:id` 工具页 |
| PDF 写入 | `@cantoo/pdf-lib` 2.11.1（锁定精确版本） | 官方 pdf-lib 不支持加密文档；该分支可加解密、可增量保存 |
| PDF 渲染 | pdfjs-dist 6（动态按需加载） | 缩略图、转图片、压缩都走它 |
| 测试 | Vitest（引擎层 + 渲染冒烟） | 见 `src/engines/*.test.ts`、`src/app/app.test.tsx` |

## 开发

```bash
pnpm install
pnpm dev        # 本地开发
pnpm typecheck  # tsc -b
pnpm lint
pnpm test
pnpm build
```

> 若 `pnpm install` 报 `ERR_SQLITE_ERROR`（HOME 不可写），把 store/cache 指到可写目录：
> `pnpm install --store-dir ./.pnpm-store --cache-dir ./.pnpm-cache`

## 结构

```
src/
  app/            壳、路由、首页分组网格、工具页
  tools/registry.tsx   工具唯一事实源（分组、首页网格与路由都由它生成）
  tools/<id>/      每个工具一个目录
  engines/        可测试的纯逻辑
    ops/          合并、拆分、页面操作、图片、水印、页码、加解密、签名
    render.ts     pdf.js 文档缓存 + 缩略图/整页渲染（按需加载）
    write-client.ts / protocol.ts   与写入 Worker 的协议
  workers/        pdf-lib 写入 Worker
  components/     PageGrid、FileDrop、签名板、进度与工具页公共 hook
    preview/      实时预览编辑器（页画布、拖拽层、页范围缩略图条、编辑外壳）
  lib/            错误码、画布/图片、下载、zip、格式化、cn
```

## 线程模型

主线程只做 UI 与画布渲染；`@cantoo/pdf-lib` 的解析与写入跑在 `src/workers/write.worker.ts`；pdf.js 自带 Worker 负责解析（渲染回到主线程 canvas）。不要在自建 Worker 里再启动 pdf.js（iOS Safari 不支持嵌套 Worker）。

## 已知边界

- 压缩会重新渲染页面：扫描件收益最大，纯文字 PDF 可能变大，且文字将不可再选中。
- 解密靠重建文档实现，页面内容保留，但书签、表单域与附件会丢（见 `docs/adr/0004-decrypt-by-rebuild.md`）。
- 中文水印以 PNG 图片嵌入（浏览器字体渲染），不可选中；纯拉丁水印是矢量文字。
- 明确不做：Word/Excel ↔ PDF、OCR、网页转 PDF、PDF/A、涂黑（Redact 只能画黑框，底层文字仍在）。

## 部署

挂在 lab 展示站的 `/pdf-tool/` 子路径：`https://woodensail-lab.github.io/pdf-tool/`（GitHub Pages 项目页）。

- 构建自带 `base: /pdf-tool/`，并额外产出 `dist/404.html`（`index.html` 的副本）。Pages 对未命中路径返回它，`/t/:id` 深链刷新不会白屏。
- 推送 `main` 后由 `.github/workflows/deploy.yml` 构建并部署；仓库 Settings → Pages 的 Source 选 “GitHub Actions”。
- header 里回展示站的入口地址来自构建时的 `VITE_LAB_HOME`，本地不设则不渲染。
- 本地预览子路径产物：`pnpm build && pnpm preview`，打开 `http://localhost:4173/pdf-tool/`。

## 文档

- `GLOSSARY.md`：领域术语与界面文案的定名
- `docs/adr/`：难以逆转的架构决策
- `docs/decisions/`：grill 阶段的决策台账