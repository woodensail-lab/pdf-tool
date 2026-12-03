import { useCallback, useState } from 'react'
import { assertPdfFile } from '@/engines/limits'
import { releasePdf } from '@/engines/render'
import { cancelJob, runJob } from '@/engines/write-client'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type SinglePdf = {
  file: File | null
  data: Uint8Array | null
  pageCount: number | null
  key: string
  busy: boolean
  error: string | null
  pick: (files: File[]) => Promise<void>
  run: <T>(task: () => Promise<T>) => Promise<T | null>
  fail: (message: string) => void
  cancel: () => void
  reset: () => void
}

/** 单文件工具的公共状态：选择、检查、忙碌与错误处理。 */
export function useSinglePdf(): SinglePdf {
  const [file, setFile] = useState<File | null>(null)
  const [data, setData] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = useCallback(async (files: File[]) => {
    const next = files[0]
    if (!next) return
    setError(null)
    try {
      assertPdfFile(next)
      const bytes = new Uint8Array(await next.arrayBuffer())
      const inspected = await runJob({ op: 'inspect', buffer: bytes.buffer.slice(0) })
      setFile(next)
      setData(bytes)
      setPageCount(inspected.pageCount)
      setKey((previous) => {
        releasePdf(previous)
        return crypto.randomUUID()
      })
    } catch (cause) {
      setFile(null)
      setData(null)
      setPageCount(null)
      setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
    }
  }, [])

  const run = useCallback(async <T,>(task: () => Promise<T>): Promise<T | null> => {
    setBusy(true)
    setError(null)
    try {
      return await task()
    } catch (cause) {
      setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
      return null
    } finally {
      setBusy(false)
    }
  }, [])

  const fail = useCallback((message: string) => setError(message), [])

  /** 取消 = 终止写入 Worker；挂起的 Promise 不会再回来，所以这里直接把忙碌状态收掉。 */
  const cancel = useCallback(() => {
    cancelJob()
    setBusy(false)
    setError('已取消本次处理。')
  }, [])

  const reset = useCallback(() => {
    setKey((previous) => {
      releasePdf(previous)
      return crypto.randomUUID()
    })
    setFile(null)
    setData(null)
    setPageCount(null)
    setError(null)
  }, [])

  return { file, data, pageCount, key, busy, error, pick, run, fail, cancel, reset }
}