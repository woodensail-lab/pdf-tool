import { degrees, PDFDocument, StandardFonts } from '@cantoo/pdf-lib'
import { toPdfError } from '@/lib/errors'

export type WatermarkPlacement = {
  /** 旋转中心与内容尺寸都为点（pt）。 */
  centerX: number
  centerY: number
  width: number
  height: number
  angle: number
}

/**
 * 旋转是绕 (x, y) 左下角进行的，所以要让内容绕中心转，得先把 x/y 反向偏移。
 */
export function rotatedOrigin(placement: WatermarkPlacement): { x: number; y: number } {
  const radians = (placement.angle * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const dx = (placement.width / 2) * cos - (placement.height / 2) * sin
  const dy = (placement.width / 2) * sin + (placement.height / 2) * cos
  return { x: placement.centerX - dx, y: placement.centerY - dy }
}

export type TextWatermarkOptions = { text: string; opacity: number; angle: number; size: number }

/** 只能处理拉丁字符的水印；中文请走图片水印（浏览器字体渲染成 PNG 再贴）。 */
export async function addTextWatermark(
  bytes: Uint8Array,
  options: TextWatermarkOptions,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const font = await doc.embedFont(StandardFonts.HelveticaBold)

    for (const page of doc.getPages()) {
      const { width, height } = page.getSize()
      const textWidth = font.widthOfTextAtSize(options.text, options.size)
      const textHeight = options.size
      const stepX = textWidth + options.size * 1.6
      const stepY = options.size * 3.2
      const rows = Math.max(1, Math.ceil(height / stepY))
      const columns = Math.max(1, Math.ceil(width / stepX))

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const centerX = column * stepX + stepX / 2 + (row % 2 === 0 ? 0 : stepX / 2)
          const centerY = row * stepY + stepY / 2
          if (centerX > width + textWidth || centerY > height + textHeight) continue
          const { x, y } = rotatedOrigin({
            centerX,
            centerY,
            width: textWidth,
            height: textHeight,
            angle: options.angle,
          })
          page.drawText(options.text, {
            x,
            y,
            size: options.size,
            font,
            opacity: options.opacity,
            rotate: degrees(options.angle),
          })
        }
      }
    }

    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}

export type ImageWatermarkOptions = { opacity: number; angle: number; scale: number }

/** 贴一张 PNG 到每页中央，用于中文水印或 Logo。scale 是图片宽度占页面宽度的比例。 */
export async function addImageWatermark(
  bytes: Uint8Array,
  png: Uint8Array,
  options: ImageWatermarkOptions,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const image = await doc.embedPng(png)

    for (const page of doc.getPages()) {
      const { width, height } = page.getSize()
      const drawWidth = width * options.scale
      const drawHeight = (image.height / image.width) * drawWidth
      const { x, y } = rotatedOrigin({
        centerX: width / 2,
        centerY: height / 2,
        width: drawWidth,
        height: drawHeight,
        angle: options.angle,
      })
      page.drawImage(image, {
        x,
        y,
        width: drawWidth,
        height: drawHeight,
        opacity: options.opacity,
        rotate: degrees(options.angle),
      })
    }

    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}