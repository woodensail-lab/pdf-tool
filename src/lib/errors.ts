export type PdfErrorCode =
  | 'NOT_PDF'
  | 'TOO_LARGE'
  | 'NEED_TWO_FILES'
  | 'NO_FILES'
  | 'ENCRYPTED'
  | 'WRONG_PASSWORD'
  | 'CORRUPT'
  | 'BAD_RANGE'
  | 'WORKER_FAILED'

export const errorMessages: Record<PdfErrorCode, string> = {
  NOT_PDF: '只支持 PDF 文件。',
  TOO_LARGE: '文件超过大小上限（单个 100MB，合计 300MB）。',
  NEED_TWO_FILES: '至少选择两个 PDF 文件才能合并。',
  NO_FILES: '请先选择文件。',
  ENCRYPTED: '这个文件有密码保护，请先解除密码再处理。',
  WRONG_PASSWORD: '密码不正确，请确认后再试。',
  CORRUPT: '文件无法解析，可能已经损坏。',
  BAD_RANGE: '页码范围无效，请按「1-3,5」这样的格式填写。',
  WORKER_FAILED: '处理失败，请重试或换一个文件。',
}

export class PdfToolError extends Error {
  readonly code: PdfErrorCode

  constructor(code: PdfErrorCode, detail?: string) {
    super(detail ?? errorMessages[code])
    this.name = 'PdfToolError'
    this.code = code
  }
}

/** 把底层库抛出的异常收敛成用户能看懂的错误码。 */
export function toPdfError(error: unknown): PdfToolError {
  if (error instanceof PdfToolError) return error
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  if (name === 'EncryptedPDFError' || /encrypted/i.test(message)) {
    return new PdfToolError('ENCRYPTED')
  }
  if (/password/i.test(message)) {
    return new PdfToolError('WRONG_PASSWORD')
  }
  return new PdfToolError('CORRUPT')
}