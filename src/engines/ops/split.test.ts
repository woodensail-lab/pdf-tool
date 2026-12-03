import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import {
  cutsForEveryPages,
  fileNameFor,
  segmentLabel,
  toSegments,
} from '@/engines/ops/segments'
import { splitPdf } from '@/engines/ops/split'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage()
  return doc.save()
}

describe('toSegments', () => {
  it('没有切点时整份是一段', () => {
    expect(toSegments([], 5)).toEqual([{ from: 1, to: 5 }])
  })

  it('第 1 页隐含一个切点', () => {
    expect(toSegments([3], 5)).toEqual([
      { from: 1, to: 2 },
      { from: 3, to: 5 },
    ])
  })

  it('切点排序并去重', () => {
    expect(toSegments([4, 2, 4], 5)).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
      { from: 4, to: 5 },
    ])
  })

  it('越界切点报错', () => {
    expect(() => toSegments([6], 5)).toThrow('超出文档')
  })

  it('非整数切点报错', () => {
    expect(() => toSegments([1.5], 5)).toThrow('超出文档')
  })
})

describe('cutsForEveryPages', () => {
  it('每 2 页切一次，最后一份可以不足', () => {
    expect(toSegments(cutsForEveryPages(2, 5), 5)).toEqual([
      { from: 1, to: 2 },
      { from: 3, to: 4 },
      { from: 5, to: 5 },
    ])
  })

  it('每份页数超过总页数时只有一份', () => {
    expect(cutsForEveryPages(10, 5)).toEqual([1])
  })

  it('每 1 页就是每页一个文件', () => {
    expect(cutsForEveryPages(1, 3)).toEqual([1, 2, 3])
  })

  it('非正整数页数报错', () => {
    expect(() => cutsForEveryPages(0, 5)).toThrow('正整数')
    expect(() => cutsForEveryPages(1.5, 5)).toThrow('正整数')
  })
})

describe('segmentLabel', () => {
  it('单页不带连字符', () => {
    expect(segmentLabel({ from: 2, to: 2 })).toBe('2')
    expect(fileNameFor('a', { from: 2, to: 2 })).toBe('a-2.pdf')
  })

  it('多页用起止页', () => {
    expect(fileNameFor('合同', { from: 1, to: 3 })).toBe('合同-1-3.pdf')
  })
})

describe('splitPdf', () => {
  it('每段生成一个文件，页数正确', async () => {
    const outputs = await splitPdf(await makePdf(5), [1, 4], '合同')
    expect(outputs.map((output) => output.name)).toEqual(['合同-1-3.pdf', '合同-4-5.pdf'])

    const [first, second] = await Promise.all(
      outputs.map((output) => PDFDocument.load(output.data)),
    )
    expect(first?.getPageCount()).toBe(3)
    expect(second?.getPageCount()).toBe(2)
  })

  it('每页一个文件时单页命名不带连字符', async () => {
    const outputs = await splitPdf(await makePdf(3), [1, 2, 3], 'a')
    expect(outputs.map((output) => output.name)).toEqual(['a-1.pdf', 'a-2.pdf', 'a-3.pdf'])
  })

  it('每生成一份就上报一次进度', async () => {
    const steps: number[] = []
    await splitPdf(await makePdf(3), [1, 2, 3], 'a', (done, total) => {
      expect(total).toBe(3)
      steps.push(done)
    })
    expect(steps).toEqual([1, 2, 3])
  })

  it('越界切点不产出任何文件', async () => {
    await expect(splitPdf(await makePdf(3), [4], 'a')).rejects.toThrow('超出文档')
  })
})