import { useCallback, useState } from 'react'
import { PdfToolError, toPdfError } from '@/lib/errors'

export type Task = {
  busy: boolean
  error: string | null
  run: <T>(task: () => Promise<T>) => Promise<T | null>
  fail: (message: string) => void
}

/** 不需要选 PDF 的工具（如图片转 PDF）只要忙碌与错误处理。 */
export function useTask(): Task {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  return { busy, error, run, fail }
}