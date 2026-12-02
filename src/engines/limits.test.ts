import { describe, expect, it } from 'vitest'
import { assertPdfFile, assertTotalSize, MAX_FILE_BYTES, MAX_TOTAL_BYTES } from '@/engines/limits'

function fakeFile(name: string, size: number, type = 'application/pdf'): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe('assertPdfFile', () => {
  it('接受 PDF', () => {
    expect(() => assertPdfFile(fakeFile('a.pdf', 10))).not.toThrow()
  })

  it('扩展名是 .pdf 但 MIME 缺失也接受', () => {
    expect(() => assertPdfFile(fakeFile('a.PDF', 10, ''))).not.toThrow()
  })

  it('拒绝非 PDF', () => {
    expect(() => assertPdfFile(fakeFile('a.docx', 10, ''))).toThrow('不是 PDF 文件')
  })

  it('单个文件超过上限时在选择阶段就拒绝', () => {
    expect(() => assertPdfFile(fakeFile('big.pdf', MAX_FILE_BYTES + 1))).toThrow('超过 100MB')
  })
})

describe('assertTotalSize', () => {
  it('合计超限时报错', () => {
    const files = [fakeFile('a.pdf', MAX_TOTAL_BYTES / 2), fakeFile('b.pdf', MAX_TOTAL_BYTES)]
    expect(() => assertTotalSize(files)).toThrow('合计超过 300MB')
  })

  it('合计在上限内不报错', () => {
    expect(() => assertTotalSize([fakeFile('a.pdf', 1024)])).not.toThrow()
  })
})