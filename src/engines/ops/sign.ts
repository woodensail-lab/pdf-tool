import { PDFDocument } from '@cantoo/pdf-lib'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type StampOptions = {
  /** 0 起的页序；'last' 表示最后一页。 */
  page: number | 'last'
  /** 位置为页面比例，0–1，原点在左下角。 */
  xPct: number
  yPct: number
  widthPct: number
}

/** 把一张 PNG（签名、印章、Logo）贴到指定页。 */
export async function stampImage(
  bytes: Uint8Array,
  png: Uint8Array,
  options: StampOptions,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const image = await doc.embedPng(png)
    const pages = doc.getPages()
    if (pages.length === 0) throw new PdfToolError('BAD_RANGE', '文档没有页面。')

    const index = options.page === 'last' ? pages.length - 1 : options.page
    const page = pages[index]
    if (!page) throw new PdfToolError('BAD_RANGE', '页码超出文档范围。')

    const { width, height } = page.getSize()
    const drawWidth = width * options.widthPct
    const drawHeight = (image.height / image.width) * drawWidth

    page.drawImage(image, {
      x: width * options.xPct - drawWidth / 2,
      y: height * options.yPct - drawHeight / 2,
      width: drawWidth,
      height: drawHeight,
    })

    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}