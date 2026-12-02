/** 把画布内容转成 PNG 字节，供 worker 侧 embedPng 使用。 */
export async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('画布导出失败')
  return new Uint8Array(await blob.arrayBuffer())
}

export type TextImageOptions = {
  fontSize: number
  color: string
  padding: number
}

/**
 * 把一段文字渲染成透明背景的 PNG。
 * 中文水印无法用 PDF 标准字体绘制，走这条路可以用上系统里的中文字体。
 */
export async function textToPng(text: string, options: TextImageOptions): Promise<Uint8Array> {
  const probe = document.createElement('canvas')
  const probeContext = probe.getContext('2d')
  if (!probeContext) throw new Error('无法创建画布')

  const font = `600 ${options.fontSize}px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif`
  probeContext.font = font
  const metrics = probeContext.measureText(text)
  const width = Math.ceil(metrics.width + options.padding * 2)
  const height = Math.ceil(options.fontSize * 1.4 + options.padding * 2)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建画布')

  context.font = font
  context.fillStyle = options.color
  context.textBaseline = 'middle'
  context.fillText(text, options.padding, height / 2)
  return await canvasToPngBytes(canvas)
}