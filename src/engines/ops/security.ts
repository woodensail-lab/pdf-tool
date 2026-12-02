import { PDFDocument } from '@cantoo/pdf-lib'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type EncryptOptions = { userPassword: string; ownerPassword?: string }

/** AES-256（修订版 6）。只设打开密码，权限默认放开，避免误伤用户自己的使用。 */
export async function encryptPdf(bytes: Uint8Array, options: EncryptOptions): Promise<Uint8Array> {
  if (options.userPassword.length === 0) {
    throw new PdfToolError('BAD_RANGE', '请设置一个打开密码。')
  }
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    doc.encrypt({
      userPassword: options.userPassword,
      ownerPassword: options.ownerPassword ?? options.userPassword,
      permissions: {
        printing: 'highResolution',
        modifying: true,
        copying: true,
        annotating: true,
        fillingForms: true,
        contentAccessibility: true,
        documentAssembly: true,
      },
    })
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}

/**
 * 去掉密码保护。原文对象带着安全处理器，直接保存仍会是加密文件，
 * 所以这里把页面复制进一个全新文档：页面内容原样保留，书签与表单域会丢。
 */
export async function decryptPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  try {
    const source = await PDFDocument.load(bytes, { password, updateMetadata: false })
    const doc = await PDFDocument.create()
    const pages = await doc.copyPages(source, source.getPageIndices())
    for (const page of pages) doc.addPage(page)
    doc.setProducer('PDF 工作台')
    doc.setCreationDate(new Date())
    return await doc.save()
  } catch (error) {
    throw toPdfError(error)
  }
}