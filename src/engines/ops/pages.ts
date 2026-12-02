import { degrees, PDFDocument } from '@cantoo/pdf-lib'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type RotationAngle = 90 | 180 | 270

async function load(bytes: Uint8Array): Promise<PDFDocument> {
  return await PDFDocument.load(bytes, { updateMetadata: false })
}

function assertPages(pages: number[], pageCount: number): number[] {
  if (pages.length === 0) throw new PdfToolError('BAD_RANGE', '请至少选择一页。')
  const unique = [...new Set(pages)].sort((a, b) => a - b)
  if (unique.some((page) => page < 1 || page > pageCount)) {
    throw new PdfToolError('BAD_RANGE', `页码超出文档范围（共 ${pageCount} 页）。`)
  }
  return unique
}

/** 删除指定页（1 起）。剩下不足一页时拒绝，避免产出空文档。 */
export async function deletePages(bytes: Uint8Array, pages: number[]): Promise<Uint8Array> {
  try {
    const doc = await load(bytes)
    const targets = assertPages(pages, doc.getPageCount())
    if (targets.length >= doc.getPageCount()) {
      throw new PdfToolError('BAD_RANGE', '不能删除全部页面，请至少保留一页。')
    }
    for (const page of [...targets].reverse()) doc.removePage(page - 1)
    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}

/** 只保留指定页，输出一份新 PDF。 */
export async function extractPages(bytes: Uint8Array, pages: number[]): Promise<Uint8Array> {
  try {
    const source = await load(bytes)
    const targets = assertPages(pages, source.getPageCount())
    const doc = await PDFDocument.create()
    const copied = await doc.copyPages(source, targets.map((page) => page - 1))
    for (const page of copied) doc.addPage(page)
    doc.setProducer('PDF 工作台')
    doc.setCreationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}

/** 旋转页面；pages 为 null 表示整份文档。角度按顺时针累加。 */
export async function rotatePages(
  bytes: Uint8Array,
  pages: number[] | null,
  angle: RotationAngle,
): Promise<Uint8Array> {
  try {
    const doc = await load(bytes)
    const count = doc.getPageCount()
    const targets = pages === null ? Array.from({ length: count }, (_, i) => i + 1) : assertPages(pages, count)
    for (const pageNumber of targets) {
      const page = doc.getPage(pageNumber - 1)
      const current = page.getRotation().angle
      page.setRotation(degrees((current + angle) % 360))
    }
    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}