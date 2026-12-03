import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'

type PdfJs = typeof import('pdfjs-dist')

/** pdf.js 只在真正要渲染时才加载，避免首屏被它拖慢。 */
let pdfjsModule: Promise<PdfJs> | null = null

function pdfjs(): Promise<PdfJs> {
  pdfjsModule ??= (async () => {
    const [module, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    module.GlobalWorkerOptions.workerSrc = worker.default
    return module
  })()
  return pdfjsModule
}

const documents = new Map<string, PDFDocumentLoadingTask>()
const thumbnails = new Map<string, string>()
/** 编辑预览：每个 key:page 只保留当前宽度的那一张，换宽度时把旧 URL 撤掉。 */
const editPages = new Map<string, { width: number; entry: EditPageRender }>()

/** 同一份文件只解析一次；data 会被复制，因为 pdf.js 会把它转移给 worker。 */
export async function loadPdf(key: string, data: Uint8Array): Promise<PDFDocumentProxy> {
  const cached = documents.get(key)
  if (cached) return cached.promise
  const { getDocument } = await pdfjs()
  const task = getDocument({ data: data.slice() })
  documents.set(key, task)
  task.promise.catch(() => documents.delete(key))
  return task.promise
}

export function releasePdf(key: string): void {
  const task = documents.get(key)
  documents.delete(key)
  void task?.destroy().catch(() => {})
  for (const cacheKey of thumbnails.keys()) {
    if (cacheKey.startsWith(`${key}:`)) thumbnails.delete(cacheKey)
  }
  for (const [cacheKey, entry] of editPages) {
    if (!cacheKey.startsWith(`${key}:`)) continue
    URL.revokeObjectURL(entry.entry.url)
    editPages.delete(cacheKey)
  }
}

type RenderOptions = { scale?: number; maxWidth?: number }

async function renderToCanvas(
  doc: PDFDocumentProxy,
  pageNumber: number,
  options: RenderOptions,
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  const scale = options.maxWidth ? options.maxWidth / base.width : (options.scale ?? 1.5)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建画布')

  await page.render({ canvas, canvasContext: context, viewport }).promise
  page.cleanup()
  return canvas
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片编码失败'))),
      type,
      quality,
    )
  })
}

/** 缩略图：同一页只渲染一次，结果按 data URL 缓存。 */
export async function renderThumbnail(
  key: string,
  data: Uint8Array,
  pageNumber: number,
): Promise<string> {
  const cacheKey = `${key}:${pageNumber}`
  const cached = thumbnails.get(cacheKey)
  if (cached) return cached

  const doc = await loadPdf(key, data)
  const canvas = await renderToCanvas(doc, pageNumber, { maxWidth: 200 })
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.7)
  const url = URL.createObjectURL(blob)
  thumbnails.set(cacheKey, url)
  return url
}

export type RenderedImage = { blob: Blob; width: number; height: number }

export async function renderPageImage(
  key: string,
  data: Uint8Array,
  pageNumber: number,
  options: { scale: number; type: 'image/jpeg' | 'image/png'; quality?: number },
): Promise<RenderedImage> {
  const doc = await loadPdf(key, data)
  const canvas = await renderToCanvas(doc, pageNumber, { scale: options.scale })
  const blob = await canvasToBlob(canvas, options.type, options.quality ?? 0.85)
  return { blob, width: canvas.width, height: canvas.height }
}

export type RenderedPageForCompression = { bytes: Uint8Array; widthPt: number; heightPt: number }

/** 压缩用：把一页渲染成 JPEG，并带回原始页面尺寸（点）。 */
export async function renderPageAsJpeg(
  key: string,
  data: Uint8Array,
  pageNumber: number,
  options: { scale: number; quality: number },
): Promise<RenderedPageForCompression> {
  const doc = await loadPdf(key, data)
  const page = await doc.getPage(pageNumber)
  const points = page.getViewport({ scale: 1 })

  const canvas = await renderToCanvas(doc, pageNumber, { scale: options.scale })
  const blob = await canvasToBlob(canvas, 'image/jpeg', options.quality)
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { bytes, widthPt: points.width, heightPt: points.height }
}

export async function pdfPageCount(key: string, data: Uint8Array): Promise<number> {
  const doc = await loadPdf(key, data)
  return doc.numPages
}
export type EditPageRender = {
  url: string
  /**
   * 显示尺寸，单位 pt。pdf.js 的 viewport 已经把 /Rotate 烘焙进来了，
   * 所以这就是用户在屏幕上看到的宽高——预览的坐标系就是这个平面。
   */
  widthPt: number
  heightPt: number
}

/** 编辑器里的当前页：按容器宽度渲染，尺寸信息随图一起返回。 */
export async function renderPageForEdit(
  key: string,
  data: Uint8Array,
  pageNumber: number,
  maxWidth: number,
): Promise<EditPageRender> {
  const width = Math.max(160, Math.round(maxWidth))
  const cacheKey = `${key}:edit:${pageNumber}`
  const cached = editPages.get(cacheKey)
  if (cached && cached.width === width) return cached.entry

  const doc = await loadPdf(key, data)
  const page = await doc.getPage(pageNumber)
  const viewport = page.getViewport({ scale: 1 })
  const canvas = await renderToCanvas(doc, pageNumber, { maxWidth: width })
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85)

  if (cached) URL.revokeObjectURL(cached.entry.url)
  const entry: EditPageRender = {
    url: URL.createObjectURL(blob),
    widthPt: viewport.width,
    heightPt: viewport.height,
  }
  editPages.set(cacheKey, { width, entry })
  return entry
}
