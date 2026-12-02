import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { mergePdfs } from '@/engines/ops/merge'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage()
  return doc.save()
}

describe('mergePdfs', () => {
  it('按顺序合并，页数是各文件之和', async () => {
    const merged = await mergePdfs([await makePdf(2), await makePdf(3)])
    const doc = await PDFDocument.load(merged)
    expect(doc.getPageCount()).toBe(5)
  })

  it('保留原始页面尺寸', async () => {
    const wide = await PDFDocument.create()
    wide.addPage([600, 300])
    const tall = await PDFDocument.create()
    tall.addPage([300, 600])
    const merged = await PDFDocument.load(
      await mergePdfs([await wide.save(), await tall.save()]),
    )
    expect(merged.getPages().map((page) => page.getSize())).toEqual([
      { width: 600, height: 300 },
      { width: 300, height: 600 },
    ])
  })

  it('少于两个文件时给出明确提示', async () => {
    await expect(mergePdfs([await makePdf(1)])).rejects.toThrow('至少选择两个 PDF 文件')
  })

  it('每处理完一个文件汇报一次进度', async () => {
    const seen: number[] = []
    await mergePdfs([await makePdf(1), await makePdf(1)], (done) => seen.push(done))
    expect(seen).toEqual([1, 2])
  })

  it('损坏的字节流报「文件无法解析」而不是崩溃', async () => {
    const broken = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00, 0x01, 0x02])
    await expect(mergePdfs([broken, await makePdf(1)])).rejects.toThrow('文件无法解析')
  })
})