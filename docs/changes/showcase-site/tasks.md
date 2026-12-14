# 任务：展示站与 PDF 工具挂载

方案见 `blueprint.md`。按顺序执行；失败标 `[FAILED]` 并继续。

## 工具站（pdf-tool）

- [x] T1 构建期 base：`vite.config.ts` 按 `command` 切换 `/pdf-tool/` 与 `/`
- [x] T2 路由 basename：`src/app/router.tsx` 取 `import.meta.env.BASE_URL`
- [x] T3 回链：新增 `src/app/lab-home.ts`，`shell.tsx` header 渲染入口
- [x] T4 404 兜底：`package.json` build 追加 `cp dist/index.html dist/404.html`
- [x] T5 GitHub Actions：`.github/workflows/deploy.yml`（pnpm 11 / node 26 / build 注 `VITE_LAB_HOME` / deploy-pages）
- [x] T6 README 部署段改为 GitHub Pages + 子路径 + 回链说明

## 展示站（site/）

- [x] T7 `index.html`：wordmark、定位、项目卡、GitHub 入口、OG 标签
- [x] T8 `styles.css`：neutral + blue token，浅色、无动画、390px 可用
- [x] T9 `.nojekyll` + `README.md`（发布方式：Pages 选 main / 根目录）
- [x] T10 截图：本地按 `/pdf-tool/` 挂载构建产物，抓桌面 + 手机两张，另出 `og.png`

## 验证

- [x] T11 `typecheck` / `lint` / `test` / `build` 全绿，`dist/index.html` 资源前缀为 `/pdf-tool/`
- [x] T12 本地服务器按 `/pdf-tool/` 挂载 dist，验证根路径、深链工具页、390px 无横向滚动
- [x] T13 额外修复：编辑器网格在 390px 下横向溢出（`grid-cols-1` 约束隐式列）