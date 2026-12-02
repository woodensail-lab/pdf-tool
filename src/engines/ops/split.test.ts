import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { parseRanges } from '@/engines/ops/ranges'
import { splitPdf } from '@/engines/ops/split'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage()
  return doc.save()
}

describe('parseRanges', () => {
  it('解析多段范围', () => {
    expect(parseRanges('1-3,5', 10)).toEqual([
      { from: 1, to: 3 },
      { from: 5, to: 5 },
    ])
  })

  it('支持顿号、空格与全角逗号', () => {
    expect(parseRanges('1、2 3，4-6', 10)).toHaveLength(4)
  })

  it('无输入时报错', () => {
    expect(() => parseRanges('  ', 10)).toThrow('请填写页码')
  })

  it('越界时报错', () => {
    expect(() => parseRanges('1-11', 10)).toThrow('超出文档')
  })

  it('起止颠倒时报错', () => {
    expect(() => parseRanges('3-1', 10)).toThrow('起止顺序颠倒')
  })

  it('重叠时报错', () => {
    expect(() => parseRanges('1-3,2-4', 10)).toThrow('不能重叠')
  })

  it('看不懂的格式直接拒绝', () => {
    expect(() => parseRanges('abc', 10)).toThrow('看不懂')
  })
})

describe('splitPdf', () => {
  it('每段生成一个文件，页数正确', async () => {
    const outputs = await splitPdf(await makePdf(5), [{ from: 1, to: 2 }, { from: 4, to: 5 }], '合同')
    expect(outputs.map((output) => output.name)).toEqual(['合同-1-2.pdf', '合同-4-5.pdf'])

    const [first, second] = await Promise.all(
      outputs.map((output) => PDFDocument.load(output.data)),
    )
    expect(first?.getPageCount()).toBe(2)
    expect(second?.getPageCount()).toBe(2)
  })

  it('单页范围命名不带连字符', async () => {
    const outputs = await splitPdf(await makePdf(3), [{ from: 2, to: 2 }], 'a')
    expect(outputs[0]?.name).toBe('a-2.pdf')
  })
})