/** 分段，1 起、含首含尾。 */
export type SplitRange = { from: number; to: number }

import { PdfToolError } from '@/lib/errors'

/**
 * 切点：这一页开始新的一份。第 1 页隐含一个切点，调用方不必重复给出。
 * 这里不依赖任何 PDF 库，保证它只会被 UI 与引擎共用，不把 pdf-lib 拖进首屏包。
 */
function normalizeCuts(cuts: readonly number[], total: number): number[] {
  if (!Number.isInteger(total) || total < 1) {
    throw new PdfToolError('CORRUPT', '文档没有可拆分的页面。')
  }
  const starts = new Set<number>()
  for (const cut of cuts) {
    if (!Number.isInteger(cut) || cut < 1 || cut > total) {
      throw new PdfToolError('BAD_RANGE', `切点「${cut}」超出文档范围（共 ${total} 页）。`)
    }
    starts.add(cut)
  }
  const sorted = [...starts].sort((a, b) => a - b)
  if (sorted[0] !== 1) sorted.unshift(1)
  return sorted
}

/** 切点 → 分段。第 i 份从第 i 个切点开始，到下一个切点前一页结束。 */
export function toSegments(cuts: readonly number[], total: number): SplitRange[] {
  const starts = normalizeCuts(cuts, total)
  return starts.map((from, index) => ({
    from,
    to: (starts[index + 1] ?? total + 1) - 1,
  }))
}

/** 每份 N 页的切点；N 大于总页数时只有第 1 页一个切点（整份输出）。 */
export function cutsForEveryPages(pagesPerFile: number, total: number): number[] {
  if (!Number.isInteger(pagesPerFile) || pagesPerFile < 1) {
    throw new PdfToolError('BAD_RANGE', '每份页数必须是正整数。')
  }
  const cuts = [1]
  for (let page = 1 + pagesPerFile; page <= total; page += pagesPerFile) cuts.push(page)
  return cuts
}

/** 文件名里的页范围：单页不带连字符。 */
export function segmentLabel(range: SplitRange): string {
  return range.from === range.to ? `${range.from}` : `${range.from}-${range.to}`
}

export function fileNameFor(base: string, range: SplitRange): string {
  return `${base}-${segmentLabel(range)}.pdf`
}