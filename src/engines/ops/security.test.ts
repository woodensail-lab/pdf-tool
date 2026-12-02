import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { decryptPdf, encryptPdf } from '@/engines/ops/security'

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) doc.addPage()
  return doc.save()
}

describe('encryptPdf / decryptPdf', () => {
  it('加密后没有密码读不出来', async () => {
    const encrypted = await encryptPdf(await makePdf(2), { userPassword: 'secret' })
    await expect(PDFDocument.load(encrypted)).rejects.toThrow()
  })

  it('带密码可以读出来，页数不变', async () => {
    const encrypted = await encryptPdf(await makePdf(2), { userPassword: 'secret' })
    const opened = await PDFDocument.load(encrypted, { password: 'secret' })
    expect(opened.getPageCount()).toBe(2)
  })

  it('解密后可以无密码打开', async () => {
    const encrypted = await encryptPdf(await makePdf(3), { userPassword: 'secret' })
    const decrypted = await decryptPdf(encrypted, 'secret')
    expect((await PDFDocument.load(decrypted)).getPageCount()).toBe(3)
  })

  it('密码错误时报「密码保护」类错误', async () => {
    const encrypted = await encryptPdf(await makePdf(1), { userPassword: 'secret' })
    await expect(decryptPdf(encrypted, 'wrong')).rejects.toMatchObject({ code: 'WRONG_PASSWORD' })
  })

  it('空密码直接拒绝', async () => {
    await expect(encryptPdf(await makePdf(1), { userPassword: '' })).rejects.toThrow('打开密码')
  })
})