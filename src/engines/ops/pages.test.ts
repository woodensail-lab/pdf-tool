import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { deletePages, extractPages, rotatePages } from '@/engines/ops/pages'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage()
  return doc.save()
}

describe('deletePages', () => {
  it('删掉指定页后剩余页数正确', async () => {
    const result = await deletePages(await makePdf(5), [1, 3])
    expect((await PDFDocument.load(result)).getPageCount()).toBe(3)
  })

  it('不允许删光全部页面', async () => {
    await expect(deletePages(await makePdf(3), [1, 2, 3])).rejects.toThrow('不能删除全部页面')
  })

  it('页码越界时报错', async () => {
    await expect(deletePages(await makePdf(3), [9])).rejects.toThrow('超出文档范围')
  })
})

describe('extractPages', () => {
  it('按选择生成新文档', async () => {
    const result = await extractPages(await makePdf(4), [2, 4])
    expect((await PDFDocument.load(result)).getPageCount()).toBe(2)
  })

  it('没选页时报错', async () => {
    await expect(extractPages(await makePdf(4), [])).rejects.toThrow('请至少选择一页')
  })
})

describe('rotatePages', () => {
  it('整份顺时针旋转 90 度', async () => {
    const result = await rotatePages(await makePdf(2), null, 90)
    const doc = await PDFDocument.load(result)
    expect(doc.getPages().map((page) => page.getRotation().angle)).toEqual([90, 90])
  })

  it('旋转角度在 360 度处归零', async () => {
    const once = await rotatePages(await makePdf(1), [1], 270)
    const twice = await rotatePages(once, [1], 90)
    const doc = await PDFDocument.load(twice)
    expect(doc.getPage(0).getRotation().angle).toBe(0)
  })
})