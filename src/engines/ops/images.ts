import { PDFDocument } from '@cantoo/pdf-lib'
import { toPdfError } from '@/lib/errors'

export type ImageKind = 'jpeg' | 'png'

export type ImageInput = { bytes: Uint8Array; kind: ImageKind }

export type PageSizeOption = 'a4' | 'fit'

export type ImagesToPdfOptions = { pageSize: PageSizeOption; margin: number }

const A4: [number, number] = [595.28, 841.89]

/** 把图片按顺序放进一份 PDF。fit = 页面贴合图片，a4 = 按图片方向自动选纵向/横向。 */
export async function imagesToPdf(
  images: ImageInput[],
  options: ImagesToPdfOptions,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.create()
    const margin = Math.max(0, options.margin)

    for (const image of images) {
      const embedded =
        image.kind === 'jpeg'
          ? await doc.embedJpg(image.bytes)
          : await doc.embedPng(image.bytes)

      if (options.pageSize === 'fit') {
        const page = doc.addPage([embedded.width + margin * 2, embedded.height + margin * 2])
        page.drawImage(embedded, {
          x: margin,
          y: margin,
          width: embedded.width,
          height: embedded.height,
        })
        continue
      }

      const landscape = embedded.width > embedded.height
      const [baseWidth, baseHeight] = A4
      const pageWidth = landscape ? baseHeight : baseWidth
      const pageHeight = landscape ? baseWidth : baseHeight
      const page = doc.addPage([pageWidth, pageHeight])
      const maxWidth = pageWidth - margin * 2
      const maxHeight = pageHeight - margin * 2
      const scale = Math.min(maxWidth / embedded.width, maxHeight / embedded.height)
      const drawWidth = embedded.width * scale
      const drawHeight = embedded.height * scale
      page.drawImage(embedded, {
        x: (pageWidth - drawWidth) / 2,
        y: (pageHeight - drawHeight) / 2,
        width: drawWidth,
        height: drawHeight,
      })
    }

    doc.setProducer('PDF 工作台')
    doc.setCreationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}

export type RasterPage = { jpeg: Uint8Array; widthPt: number; heightPt: number }

/** 用渲染好的位图页重建 PDF，供压缩与 PDF 转图片后的回装使用。 */
export async function assembleRasterPdf(pages: RasterPage[]): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.create()
    for (const page of pages) {
      const image = await doc.embedJpg(page.jpeg)
      const created = doc.addPage([page.widthPt, page.heightPt])
      created.drawImage(image, { x: 0, y: 0, width: page.widthPt, height: page.heightPt })
    }
    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}