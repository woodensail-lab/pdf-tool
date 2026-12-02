import { PDFDocument } from '@cantoo/pdf-lib'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type ProgressFn = (done: number, total: number) => void

/**
 * 合并多个 PDF。单页复制而不是渲染重编码，因此原始质量与文字层都会保留。
 */
export async function mergePdfs(
  inputs: Uint8Array[],
  onProgress?: ProgressFn,
): Promise<Uint8Array> {
  if (inputs.length < 2) throw new PdfToolError('NEED_TWO_FILES')

  try {
    const merged = await PDFDocument.create()
    for (const [index, bytes] of inputs.entries()) {
      const source = await PDFDocument.load(bytes, { updateMetadata: false })
      const pages = await merged.copyPages(source, source.getPageIndices())
      for (const page of pages) merged.addPage(page)
      onProgress?.(index + 1, inputs.length)
    }
    merged.setProducer('PDF 工作台')
    merged.setCreationDate(new Date())
    return await merged.save()
  } catch (error) {
    throw toPdfError(error)
  }
}