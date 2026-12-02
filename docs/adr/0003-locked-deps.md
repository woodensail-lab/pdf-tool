# PDF 库锁定 @cantoo/pdf-lib 2.11.1，TypeScript 停在 6.x

写入库用社区分支 `@cantoo/pdf-lib`（精确锁定 2.11.1），TypeScript 用 6.0.x。

理由：官方 pdf-lib 明确不支持加密文档，而加密/解密是「纯前端」最有说服力的卖点；该分支支持 AES-256 加解密、增量保存与 fontkit（中文水印/页码需要）。TypeScript 7 是原生重写版本，typescript-eslint 8.x 的 peer 范围仍是 `<6.1.0`，上 7 就只能放弃类型感知 lint。

代价：非官方分支有 API 漂移与停更风险，升级必须人工验证、不允许自动升版；TS 6 拿不到 7 的编译速度。