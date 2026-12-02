import { PdfToolError } from '@/lib/errors'

export const MAX_FILE_BYTES = 100 * 1024 * 1024
export const MAX_TOTAL_BYTES = 300 * 1024 * 1024

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/** 选择文件时立刻拦截，避免用户等到处理阶段才发现不行。 */
export function assertPdfFile(file: File): void {
  if (!isPdf(file)) throw new PdfToolError('NOT_PDF', `「${file.name}」不是 PDF 文件。`)
  if (file.size > MAX_FILE_BYTES) {
    throw new PdfToolError('TOO_LARGE', `「${file.name}」超过 100MB，无法在浏览器内处理。`)
  }
}

export function assertTotalSize(files: File[]): void {
  const total = files.reduce((sum, file) => sum + file.size, 0)
  if (total > MAX_TOTAL_BYTES) {
    throw new PdfToolError('TOO_LARGE', '所选文件合计超过 300MB，请分批处理。')
  }
}