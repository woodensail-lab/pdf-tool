# PDF 工作台

一个纯前端的在线 PDF 工具站：文件在浏览器内解析、处理、下载，不上传服务器。

## 状态

已实现：合并 PDF、拆分 PDF。其余工具见下方「路线图」，代码骨架已按工具注册表就位。

## 技术栈

| 用途 | 选型 | 说明 |
| --- | --- | --- |
| 构建 | Vite 8 + React 19 + TypeScript 6 | TS 停在 6.x：typescript-eslint 尚不支持 7.x |
| 样式 | Tailwind CSS 4（`@tailwindcss/vite`，CSS-first） | 不建 `tailwind.config.js` |
| 路由 | react-router 8（history 路由） | `/` 工具网格，`/t/:id` 工具页 |
| PDF 写入 | `@cantoo/pdf-lib` 2.11.1（锁定精确版本） | 官方 pdf-lib 不支持加密文档；该分支可加解密、可增量保存 |
| PDF 渲染 | pdfjs-dist 6（解析在自带 Worker） | 供后续缩略图 / 转图片工具使用 |
| 测试 | Vitest（node 环境，只测引擎层） | 见 `src/engines/*.test.ts` |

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
  app/            壳、路由、首页、工具页
  tools/registry.tsx   工具唯一事实源（首页网格与路由由它生成）
  tools/<id>/      每个工具一个目录
  engines/        可测试的纯逻辑：limits / ops / protocol / write-client
  workers/        pdf-lib 写入 Worker
  components/     FileDrop、进度条、UI 原语
  lib/            错误码、格式化、下载、zip、cn
```

## 线程模型

主线程只做 UI；`@cantoo/pdf-lib` 的解析与写入跑在 `src/workers/write.worker.ts`；pdf.js 自带 Worker 负责后续的渲染。不要在自建 Worker 里再启动 pdf.js（iOS Safari 不支持嵌套 Worker）。

## 路线图

- P0：合并、拆分/删页重排旋转、图片→PDF、PDF→图片、压缩
- P1：加水印、加页码、叠加、加密、解密
- P2：签名、文字叠加、提取内嵌图片、PDF 对比
- 不做：Word/Excel ↔ PDF、OCR、网页转 PDF、PDF/A、涂黑（Redact 只能画黑框，底层文字仍在）

## 部署

独立站点、根路径。静态托管到 Cloudflare Pages 时需要 `_redirects`：

```
/* /index.html 200
```

## 文档

- `GLOSSARY.md`：领域术语与界面文案的定名
- `docs/adr/`：难以逆转的架构决策