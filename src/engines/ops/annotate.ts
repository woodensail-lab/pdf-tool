import {
  degrees,
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from '@cantoo/pdf-lib'
import {
  layoutPage,
  opAnchor,
  type DrawOp,
  type FontId,
  type Overlay,
  type Rotation,
} from '@/engines/ops/layout'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type AnnotateOptions = {
  /** 0 基页序，会被去重并升序处理。 */
  pages: number[]
  overlay: Overlay
  /** 布局模型里出现图片元素时必填。 */
  image: Uint8Array | null
}

function toRotation(angle: number): Rotation {
  const normalized = (((Math.round(angle / 90) * 90) % 360) + 360) % 360
  return normalized as Rotation
}

function hexToRgb(hex: string) {
  const raw = hex.replace('#', '')
  const expanded =
    raw.length === 3
      ? raw
          .split('')
          .map((char) => char + char)
          .join('')
      : raw
  const int = Number.parseInt(expanded, 16)
  return rgb(((int >> 16) & 0xff) / 255, ((int >> 8) & 0xff) / 255, (int & 0xff) / 255)
}

function drawOp(page: PDFPage, op: DrawOp, font: PDFFont | null, image: PDFImage | null): void {
  const anchor = opAnchor(op)

  if (op.kind === 'text') {
    if (!font) throw new PdfToolError('WORKER_FAILED', '字体没有加载。')
    page.drawText(op.text, {
      x: anchor.x,
      y: anchor.y,
      size: op.sizePt,
      font,
      color: hexToRgb(op.color),
      opacity: op.opacity,
      rotate: degrees(op.angle),
    })
    return
  }

  if (!image) throw new PdfToolError('WORKER_FAILED', '图片没有嵌入。')
  page.drawImage(image, {
    x: anchor.x,
    y: anchor.y,
    width: op.widthPt,
    height: op.heightPt,
    opacity: op.opacity,
    rotate: degrees(op.angle),
  })
}

/**
 * 把一份布局模型写进 PDF。预览与导出共用 `layoutPage`，所以这里画的
 * 与预览画布画的是同一串指令——位置不会漂。
 */
export async function annotate(
  bytes: Uint8Array,
  options: AnnotateOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const pageCount = doc.getPageCount()
    const pages = [...new Set(options.pages)].sort((a, b) => a - b)
    if (pages.length === 0) throw new PdfToolError('BAD_RANGE', '请至少选择一页。')
    if (pages.some((index) => index < 0 || index >= pageCount)) {
      throw new PdfToolError('BAD_RANGE', '页码超出文档范围。')
    }

    const fonts = new Map<FontId, PDFFont>()
    async function fontOf(id: FontId): Promise<PDFFont> {
      const cached = fonts.get(id)
      if (cached) return cached
      const font = await doc.embedFont(
        id === 'helvetica-bold' ? StandardFonts.HelveticaBold : StandardFonts.Helvetica,
      )
      fonts.set(id, font)
      return font
    }

    const jobs = pages.map((pageIndex, position) => {
      const page = doc.getPage(pageIndex)
      const { width, height } = page.getSize()
      const rotate = toRotation(page.getRotation().angle)
      return {
        page,
        ops: layoutPage(
          options.overlay,
          { widthPt: width, heightPt: height, rotate },
          { index: position, count: pages.length },
        ),
      }
    })

    if (options.overlay.render.kind === 'image' && !options.image) {
      throw new PdfToolError('BAD_RANGE', '缺少图片。')
    }
    const image = options.image ? await doc.embedPng(options.image) : null

    let done = 0
    for (const job of jobs) {
      for (const op of job.ops) {
        drawOp(job.page, op, op.kind === 'text' ? await fontOf(op.font) : null, image)
      }
      done += 1
      onProgress?.(done, pages.length)
    }

    doc.setProducer('PDF 工作台')
    doc.setModificationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}