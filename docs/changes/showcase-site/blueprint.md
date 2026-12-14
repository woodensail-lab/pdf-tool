# 方案：展示站与 PDF 工具挂载

台账：`docs/decisions/2026-12-14-showcase-site.md`（D1–D15）。本文只写落地做法，不重述论证。

## 方案概述

两个独立发布单元、同一个 origin：

| 单元 | 仓库 | 路径 | 构建 |
| --- | --- | --- | --- |
| 展示站 | `woodensail-lab.github.io`（新建） | `/` | 无（纯 HTML/CSS） |
| 工具站 | `pdf-tool`（已有） | `/pdf-tool/` | Vite build + Actions |

展示站只有一屏：wordmark、一句定位、一张 PDF 工具项目卡（含 2 张真实截图）、GitHub 入口。工具站改动只围绕子路径与回链，不动工具逻辑。

## 技术决策

1. **base 只在构建时切换**（D11）：`vite.config.ts` 用 `command === 'build' ? '/pdf-tool/' : '/'`，本地 dev 仍在根路径。
2. **路由 basename 取 `import.meta.env.BASE_URL`**（D11）：一处来源，dev 与构建自动一致。
3. **深链兜底用 `dist/404.html`**（D11）：构建脚本把 `index.html` 复制一份；GitHub Pages 项目页对未命中路径回这个文件，URL 不变，`BrowserRouter` 正常接管。不用 HashRouter。
4. **回链地址构建时注入**（D12）：`VITE_LAB_HOME` 由 workflow 传入，本地为空时不渲染入口，不在组件里写死 URL。
5. **展示站零依赖无构建**（D7）：`index.html` + `styles.css`，颜色取工具站的 neutral + blue token 值，不引 Tailwind。
6. **截图取自真实构建产物**（D10）：本地按 `/pdf-tool/` 挂载构建产物，用 bsk 抓桌面与手机两张，兼作 OG 图。

## 受影响文件

**pdf-tool**

- `vite.config.ts` — 增加构建期 base
- `src/app/router.tsx` — `basename`
- `src/app/lab-home.ts` — 新增，回链地址常量
- `src/app/shell.tsx` — header 回链入口
- `package.json` — build 追加 404.html 产出
- `.github/workflows/deploy.yml` — 新增，build + deploy-pages
- `README.md` — 部署段改为 GitHub Pages，补子路径与回链说明

**site/（新仓库）**

- `index.html`、`styles.css`、`.nojekyll`、`README.md`
- `shots/desktop.png`、`shots/mobile.png`、`og.png`（构建产物截图）

**文档**

- `docs/changes/showcase-site/blueprint.md`、`tasks.md`
- 验收后：`tasks.md` 状态回填

## 验证

- `pnpm typecheck` / `pnpm lint` / `pnpm test` / `pnpm build` 全绿
- 检查 `dist/index.html` 的资源前缀为 `/pdf-tool/`
- 本地静态服务器把 `dist` 挂在 `/pdf-tool/`，bsk 验证：根路径可开、`/pdf-tool/t/merge` 可开、390px 视口无横向滚动
- 线上四条（D14）由本人发布后验收，`404.html` 是第 3 条的验证点

## 发布顺序

1. 本人在 `pdf-tool` push + 开 Pages（Actions 自动构建）
2. 线上 `/pdf-tool/` 可用后，若截图需更新则重抓
3. 本人建 `woodensail-lab.github.io` 仓库、push、Pages 选 main / 根目录
4. 线上四条验收