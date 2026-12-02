import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { addPageNumbers } from '@/engines/ops/page-numbers'
import { addTextWatermark, rotatedOrigin } from '@/engines/ops/watermark'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage([595, 842])
  return doc.save()
}

describe('addTextWatermark', () => {
  it('页数与尺寸不变', async () => {
    const result = await addTextWatermark(await makePdf(3), {
      text: 'CONFIDENTIAL',
      opacity: 0.2,
      angle: 45,
      size: 36,
    })
    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
    expect(doc.getPage(0).getSize()).toEqual({ width: 595, height: 842 })
  })

  it('内容确实写进去了（字节变长）', async () => {
    const source = await makePdf(1)
    const result = await addTextWatermark(source, {
      text: 'DRAFT',
      opacity: 0.3,
      angle: 0,
      size: 40,
    })
    expect(result.byteLength).toBeGreaterThan(source.byteLength)
  })
})

describe('rotatedOrigin', () => {
  it('不旋转时居中简单成立', () => {
    expect(
      rotatedOrigin({ centerX: 100, centerY: 100, width: 20, height: 10, angle: 0 }),
    ).toEqual({ x: 90, y: 95 })
  })

  it('旋转 90 度后宽高互换', () => {
    const origin = rotatedOrigin({
      centerX: 100,
      centerY: 100,
      width: 20,
      height: 10,
      angle: 90,
    })
    expect(origin.x).toBeCloseTo(105)
    expect(origin.y).toBeCloseTo(90)
  })
})

describe('addPageNumbers', () => {
  it('起始页码与格式不影响页数', async () => {
    const result = await addPageNumbers(await makePdf(4), {
      position: 'bottom-center',
      startAt: 5,
      fontSize: 10,
      format: 'n-of-total',
    })
    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(4)
  })
})