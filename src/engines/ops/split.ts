import { PDFDocument } from '@cantoo/pdf-lib'
import type { SplitRange } from '@/engines/ops/ranges'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type SplitOutput = { name: string; data: Uint8Array }

/**
 * 按范围拆出多个 PDF。每段只复制页面，不重编码，质量不损失。
 */
export async function splitPdf(
  bytes: Uint8Array,
  ranges: SplitRange[],
  baseName: string,
): Promise<SplitOutput[]> {
  if (ranges.length === 0) throw new PdfToolError('BAD_RANGE')
  try {
    const source = await PDFDocument.load(bytes, { updateMetadata: false })
    const total = source.getPageCount()
    const outputs: SplitOutput[] = []

    for (const range of ranges) {
      if (range.to > total) {
        throw new PdfToolError('BAD_RANGE', `页码范围超出文档（共 ${total} 页）。`)
      }
      const target = await PDFDocument.create()
      const indices = Array.from(
        { length: range.to - range.from + 1 },
        (_, index) => range.from + index - 1,
      )
      const pages = await target.copyPages(source, indices)
      for (const page of pages) target.addPage(page)
      target.setProducer('PDF 工作台')
      target.setCreationDate(new Date())
      const suffix = range.from === range.to ? `${range.from}` : `${range.from}-${range.to}`
      outputs.push({ name: `${baseName}-${suffix}.pdf`, data: await target.save() })
    }
    return outputs
  } catch (error) {
    throw toPdfError(error)
  }
}