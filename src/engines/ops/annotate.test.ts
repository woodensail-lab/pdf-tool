import { degrees, PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { annotate } from '@/engines/ops/annotate'
import type { Overlay, TextOptions } from '@/engines/ops/layout'
import { PdfToolError } from '@/lib/errors'

const PNG_1PX = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
)

const TEXT: TextOptions = {
  kind: 'text',
  text: 'CONFIDENTIAL',
  font: 'helvetica-bold',
  sizePt: 36,
  color: '#111111',
  opacity: 0.2,
}

async function makePdf(pages: number, rotateSecond = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([595, 842])
    if (rotateSecond && index === 1) page.setRotation(degrees(90))
  }
  return doc.save()
}

describe('annotate', () => {
  it('把平铺水印写进去，页数与尺寸不变', async () => {
    const source = await makePdf(3)
    const overlay: Overlay = {
      kind: 'tiled',
      render: TEXT,
      tile: { offsetXPt: 0, offsetYPt: 0, gapXPt: 60, gapYPt: 120, angle: 45 },
    }

    const result = await annotate(source, { pages: [0, 1, 2], overlay, image: null })
    const doc = await PDFDocument.load(result)
    expect(doc.getPageCount()).toBe(3)
    expect(doc.getPage(0).getSize()).toEqual({ width: 595, height: 842 })
    expect(result.byteLength).toBeGreaterThan(source.byteLength)
  })

  it('旋转页不会错位到崩溃，旋转标记保留', async () => {
    const source = await makePdf(2, true)
    const overlay: Overlay = {
      kind: 'single',
      render: { kind: 'page-number', format: 'n-of-total', startAt: 1, font: 'helvetica', sizePt: 10, color: '#111111', opacity: 0.75 },
      placement: { h: 'center', v: 'bottom', dxPt: 0, dyPt: 24, angle: 0 },
    }

    const result = await annotate(source, { pages: [0, 1], overlay, image: null })
    const doc = await PDFDocument.load(result)
    expect(doc.getPage(1).getRotation().angle).toBe(90)
  })

  it('图片元素需要图片，缺了直接报错', async () => {
    const source = await makePdf(1)
    const overlay: Overlay = {
      kind: 'single',
      render: { kind: 'image', widthPt: 100, heightPt: 40, opacity: 1 },
      placement: { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 0 },
    }
    await expect(annotate(source, { pages: [0], overlay, image: null })).rejects.toBeInstanceOf(
      PdfToolError,
    )
  })

  it('图片元素能正常贴上去', async () => {
    const source = await makePdf(1)
    const overlay: Overlay = {
      kind: 'single',
      render: { kind: 'image', widthPt: 100, heightPt: 40, opacity: 1 },
      placement: { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 15 },
    }
    const result = await annotate(source, { pages: [0], overlay, image: PNG_1PX })
    expect(result.byteLength).toBeGreaterThan(source.byteLength)
  })

  it('页范围为空或越界时报 BAD_RANGE', async () => {
    const source = await makePdf(2)
    const overlay: Overlay = { kind: 'single', render: TEXT, placement: { h: 'center', v: 'center', dxPt: 0, dyPt: 0, angle: 0 } }
    await expect(annotate(source, { pages: [], overlay, image: null })).rejects.toMatchObject({
      code: 'BAD_RANGE',
    })
    await expect(annotate(source, { pages: [2], overlay, image: null })).rejects.toMatchObject({
      code: 'BAD_RANGE',
    })
  })

  it('重复页序只画一次，并按页上报进度', async () => {
    const source = await makePdf(2)
    const overlay: Overlay = { kind: 'single', render: TEXT, placement: { h: 'center', v: 'center', dxPt: 0, dyPt: 0, angle: 0 } }
    const progress: number[] = []
    await annotate(source, { pages: [1, 1, 0], overlay, image: null }, (done, total) => {
      expect(total).toBe(2)
      progress.push(done)
    })
    expect(progress).toEqual([1, 2])
  })})
