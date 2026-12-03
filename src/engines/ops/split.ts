import { PDFDocument } from '@cantoo/pdf-lib'
import { fileNameFor, toSegments } from '@/engines/ops/segments'
import { toPdfError } from '@/lib/errors'

export type SplitOutput = { name: string; data: Uint8Array }

/**
 * 按切点拆出多个 PDF。每段只复制页面，不重编码，质量不损失。
 */
export async function splitPdf(
  bytes: Uint8Array,
  cuts: readonly number[],
  baseName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<SplitOutput[]> {
  try {
    const source = await PDFDocument.load(bytes, { updateMetadata: false })
    const segments = toSegments(cuts, source.getPageCount())
    const outputs: SplitOutput[] = []

    for (const segment of segments) {
      const target = await PDFDocument.create()
      const indices = Array.from(
        { length: segment.to - segment.from + 1 },
        (_, index) => segment.from + index - 1,
      )
      const pages = await target.copyPages(source, indices)
      for (const page of pages) target.addPage(page)
      target.setProducer('PDF 工作台')
      target.setCreationDate(new Date())
      outputs.push({ name: fileNameFor(baseName, segment), data: await target.save() })
      onProgress?.(outputs.length, segments.length)
    }
    return outputs
  } catch (error) {
    throw toPdfError(error)
  }
}