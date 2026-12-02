/** 页码范围，1 起、含首含尾。 */
export type SplitRange = { from: number; to: number }

import { PdfToolError } from '@/lib/errors'

const TOKEN = /^(\d+)(?:[-~](\d+))?$/

/**
 * 解析「1-3,5」这类输入。规则：1 起、闭区间、允许逗号/顿号/空格分隔、不允许越界与重叠。
 * 这里不依赖任何 PDF 库，保证它只会被 UI 引用而不会把 pdf-lib 拖进首屏包。
 */
export function parseRanges(input: string, pageCount: number): SplitRange[] {
  const tokens = input
    .split(/[,，、\s]+/)
    .map((token) => token.trim())
    .filter(Boolean)

  if (tokens.length === 0) throw new PdfToolError('BAD_RANGE', '请填写页码范围，例如「1-3,5」。')

  const ranges = tokens.map((token) => {
    const match = TOKEN.exec(token)
    if (!match) throw new PdfToolError('BAD_RANGE', `看不懂「${token}」，请用「1-3,5」这样的格式。`)
    const from = Number(match[1])
    const to = match[2] ? Number(match[2]) : from
    if (from < 1 || to > pageCount || from > to) {
      throw new PdfToolError('BAD_RANGE', `页码范围「${token}」超出文档（共 ${pageCount} 页），或起止顺序颠倒。`)
    }
    return { from, to }
  })

  ranges.sort((a, b) => a.from - b.from)
  for (let index = 1; index < ranges.length; index += 1) {
    const previous = ranges[index - 1]
    const current = ranges[index]
    if (previous && current && current.from <= previous.to) {
      throw new PdfToolError('BAD_RANGE', '页码范围不能重叠。')
    }
  }
  return ranges
}