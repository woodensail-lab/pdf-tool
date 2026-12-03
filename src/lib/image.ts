export type PreparedImage = { buffer: ArrayBuffer; kind: 'jpeg' | 'png' }

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)
}

/** jpeg/png 直接透传；其它格式（webp/avif…）在画布上转成 JPEG，顺便垫白底避免透明变黑。 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.type === 'image/jpeg') return { buffer: await file.arrayBuffer(), kind: 'jpeg' }
  if (file.type === 'image/png') return { buffer: await file.arrayBuffer(), kind: 'png' }

  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建画布')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92),
  )
  if (!blob) throw new Error('图片转码失败')
  return { buffer: await blob.arrayBuffer(), kind: 'jpeg' }
}

/** 签名、印章等需要 PNG（透明通道）的场景。 */
export async function imageFileToPng(file: File): Promise<Uint8Array> {
  if (file.type === 'image/png') return new Uint8Array(await file.arrayBuffer())

  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建画布')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('图片转码失败')
  return new Uint8Array(await blob.arrayBuffer())
}
/** PNG 的像素尺寸，用来把签名/水印的像素宽高换算成 pt。 */
export async function pngSize(bytes: Uint8Array): Promise<{ width: number; height: number }> {
  const blob = new Blob([bytes.slice()], { type: 'image/png' })
  const bitmap = await createImageBitmap(blob)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}
