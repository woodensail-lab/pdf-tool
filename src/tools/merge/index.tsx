import { ArrowDown, ArrowUp, Download, FileText, Loader2, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { FileDrop } from '@/components/file-drop'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import { assertPdfFile, assertTotalSize } from '@/engines/limits'
import { cancelJob, runJob } from '@/engines/write-client'
import { downloadBlob } from '@/lib/download'
import { PdfToolError, toPdfError } from '@/lib/errors'
import { formatBytes, formatPageCount } from '@/lib/format'

type Item = { key: string; file: File; pageCount: number | null }

type MergeResult = { blob: Blob; filename: string }

export function MergeTool() {
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<MergeResult | null>(null)

  function reportError(cause: unknown) {
    setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
  }

  async function addFiles(files: File[]) {
    setError(null)
    setResult(null)
    try {
      for (const file of files) assertPdfFile(file)
      const additions: Item[] = files.map((file) => ({
        key: crypto.randomUUID(),
        file,
        pageCount: null,
      }))
      const next = [...items, ...additions]
      assertTotalSize(next.map((item) => item.file))
      setItems(next)

      for (const addition of additions) {
        const buffer = await addition.file.arrayBuffer()
        const { pageCount } = await runJob({ op: 'inspect', buffer })
        setItems((current) =>
          current.map((item) => (item.key === addition.key ? { ...item, pageCount } : item)),
        )
      }
    } catch (cause) {
      reportError(cause)
    }
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const next = [...items]
    const current = next[index]
    const swap = next[target]
    if (!current || !swap) return
    next[index] = swap
    next[target] = current
    setItems(next)
  }

  function remove(key: string) {
    setItems((current) => current.filter((item) => item.key !== key))
    setResult(null)
  }

  async function merge() {
    if (items.length < 2) {
      setError(toPdfError(new PdfToolError('NEED_TWO_FILES')).message)
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    setProgress({ done: 0, total: items.length })
    try {
      const buffers = await Promise.all(items.map((item) => item.file.arrayBuffer()))
      const job = await runJob({ op: 'merge', buffers }, (done, total) => setProgress({ done, total }))
      const output = job.files[0]
      if (!output) throw new PdfToolError('WORKER_FAILED')
      setResult({
        blob: new Blob([output.buffer], { type: 'application/pdf' }),
        filename: `合并结果-${items.length}个文件.pdf`,
      })
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  function cancel() {
    cancelJob()
    setBusy(false)
    setProgress(null)
    setError('已取消本次处理。')
  }

  function reset() {
    setItems([])
    setResult(null)
    setError(null)
  }

  const totalPages = items.reduce((sum, item) => sum + (item.pageCount ?? 0), 0)

  return (
    <div className="space-y-6">
      <FileDrop multiple disabled={busy} hint="拖入多个 PDF，或点下面的按钮选择" onFiles={(files) => void addFiles(files)} />

      {items.length > 0 && (
        <section className="rounded-card border border-neutral-200 bg-white">
          <header className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 text-sm text-neutral-600">
            <span>
              {items.length} 个文件 · {formatPageCount(totalPages)}
            </span>
            <button type="button" className="text-sm text-neutral-500 hover:text-neutral-800" onClick={reset}>
              清空
            </button>
          </header>
          <ul className="divide-y divide-neutral-100">
            {items.map((item, index) => (
              <li key={item.key} className="flex items-center gap-3 px-4 py-3">
                <FileText className="size-5 shrink-0 text-neutral-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-800">{item.file.name}</p>
                  <p className="text-xs text-neutral-500">
                    {formatBytes(item.file.size)}
                    {item.pageCount === null ? ' · 读取中…' : ` · ${formatPageCount(item.pageCount)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="上移"
                    disabled={index === 0 || busy}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="下移"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="移除"
                    disabled={busy}
                    onClick={() => remove(item.key)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {progress && <Progress done={progress.done} total={progress.total} label="正在合并" />}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void merge()} disabled={busy || items.length < 2}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          合并 {items.length > 0 ? `${items.length} 个文件` : ''}
        </Button>
        {busy && (
          <Button variant="secondary" onClick={cancel}>
            取消
          </Button>
        )}
        {result && (
          <>
            <Button variant="secondary" onClick={() => downloadBlob(result.blob, result.filename)}>
              <Download className="size-4" />
              下载（{formatBytes(result.blob.size)}）
            </Button>
            <Button variant="ghost" onClick={reset}>
              <RotateCcw className="size-4" />
              再处理一批
            </Button>
          </>
        )}
      </div>
    </div>
  )
}