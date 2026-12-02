import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { imagesToPdf } from '@/engines/ops/images'

// 1×1 透明 PNG
const TINY_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
)

describe('imagesToPdf', () => {
  it('每张图片一页', async () => {
    const result = await imagesToPdf(
      [
        { bytes: TINY_PNG, kind: 'png' },
        { bytes: TINY_PNG, kind: 'png' },
      ],
      { pageSize: 'a4', margin: 0 },
    )
    expect((await PDFDocument.load(result)).getPageCount()).toBe(2)
  })

  it('A4 模式使用标准页面尺寸', async () => {
    const result = await imagesToPdf([{ bytes: TINY_PNG, kind: 'png' }], {
      pageSize: 'a4',
      margin: 18,
    })
    const size = (await PDFDocument.load(result)).getPage(0).getSize()
    expect(size.width).toBeCloseTo(595.28, 1)
    expect(size.height).toBeCloseTo(841.89, 1)
  })

  it('贴合模式加上边距后略大于图片', async () => {
    const result = await imagesToPdf([{ bytes: TINY_PNG, kind: 'png' }], {
      pageSize: 'fit',
      margin: 10,
    })
    const size = (await PDFDocument.load(result)).getPage(0).getSize()
    expect(size.width).toBe(21)
    expect(size.height).toBe(21)
  })
})