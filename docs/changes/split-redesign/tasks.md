# 任务清单：拆分工具重设计

- [x] 1. 新增 `segments.ts`（切点 → 分段、每份页数 → 切点、文件名），删除 `ranges.ts`
- [x] 2. `splitPdf` 改收切点集合并上报进度
- [x] 3. Worker 协议 `ranges` → `cuts`
- [x] 4. `PageGrid` 支持切点模式（抽出 `useThumbnail`）
- [x] 5. 重写拆分页：两模式、实时产出清单、ZIP + 逐份下载
- [x] 6. `useSinglePdf` 增加 `cancel`，修正取消后卡在忙碌状态
- [x] 7. 更新注册表文案与 `BAD_RANGE` 默认文案
- [x] 8. 重写拆分引擎测试（15 条）
- [x] 9. 全量验证：typecheck / lint / test / build