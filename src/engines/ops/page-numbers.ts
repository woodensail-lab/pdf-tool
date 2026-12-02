import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib'
import { toPdfError } from '@/lib/errors'

export type NumberPosition = 'bottom-center' | 'bottom-right' | 'top-center'

export type PageNumberOptions = {
  position: NumberPosition
  startAt: number
  fontSize: number
  /** n = 只写页码；n-of-total = 页码 / 总页数 */
  format: 'n' | 'n-of-total'
}

/** 页码用标准字体绘制，只支持阿拉伯数字与「/」，因此永远可选中、可复制。 */
export async function addPageNumbers(
  bytes: Uint8Array,
  options: PageNumberOptions,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const pages = doc.getPages()
    const total = pages.length

    pages.forEach((page, index) => {
      const value = options.startAt + index
      const label = options.format === 'n' ? `${value}` : `${value} / ${options.startAt + total - 1}`
      const { width, height } = page.getSize()
      const textWidth = font.widthOfTextAtSize(label, options.fontSize)
      const margin = options.fontSize * 1.6
      const x =
        options.position === 'bottom-right'
          ? width - margin - textWidth
          : width / 2 - textWidth / 2
      const y = options.position === 'top-center' ? height - margin : margin

      page.drawText(label, {
        x,
        y,
        size: options.fontSize,
        font,
        opacity: 0.75,
      })
    })

    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}