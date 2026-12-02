import { Download, FileText, Loader2, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { FileDrop } from '@/components/file-drop'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import { assertPdfFile } from '@/engines/limits'
import { parseRanges } from '@/engines/ops/ranges'
import { cancelJob, runJob } from '@/engines/write-client'
import { downloadBlob } from '@/lib/download'
import { PdfToolError, toPdfError } from '@/lib/errors'
import { baseName, formatBytes, formatPageCount } from '@/lib/format'
import { zipFiles } from '@/lib/zip'

type Picked = { file: File; pageCount: number | null }

export function SplitTool() {
  const [picked, setPicked] = useState<Picked | null>(null)
  const [rangeInput, setRangeInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [download, setDownload] = useState<{ blob: Blob; filename: string } | null>(null)

  async function pick(files: File[]) {
    const file = files[0]
    if (!file) return
    setError(null)
    setDownload(null)
    try {
      assertPdfFile(file)
      setPicked({ file, pageCount: null })
      const buffer = await file.arrayBuffer()
      const { pageCount } = await runJob({ op: 'inspect', buffer })
      setPicked({ file, pageCount })
      if (pageCount !== null) setRangeInput(`1-${pageCount}`)
    } catch (cause) {
      setPicked(null)
      setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
    }
  }

  async function split() {
    if (!picked || picked.pageCount === null) return
    setError(null)
    setDownload(null)
    let ranges
    try {
      ranges = parseRanges(rangeInput, picked.pageCount)
    } catch (cause) {
      setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
      return
    }

    setBusy(true)
    setProgress({ done: 0, total: ranges.length })
    try {
      const buffer = await picked.file.arrayBuffer()
      const job = await runJob(
        { op: 'split', buffer, ranges, baseName: baseName(picked.file.name) },
        (done, total) => setProgress({ done, total }),
      )
      if (job.files.length === 1) {
        const only = job.files[0]
        if (!only) throw new PdfToolError('WORKER_FAILED')
        setDownload({
          blob: new Blob([only.buffer], { type: 'application/pdf' }),
          filename: only.name,
        })
      } else {
        const zipped = await zipFiles(
          job.files.map((file) => ({ name: file.name, data: new Uint8Array(file.buffer) })),
        )
        setDownload({
          blob: new Blob([zipped as BlobPart], { type: 'application/zip' }),
          filename: `${baseName(picked.file.name)}-拆分.zip`,
        })
      }
    } catch (cause) {
      setError(cause instanceof PdfToolError ? cause.message : toPdfError(cause).message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  function reset() {
    setPicked(null)
    setRangeInput('')
    setDownload(null)
    setError(null)
  }

  const pageCount = picked?.pageCount ?? null

  return (
    <div className="space-y-6">
      <FileDrop disabled={busy} hint="拖入一个 PDF，或点下面的按钮选择" onFiles={(files) => void pick(files)} />

      {picked && (
        <section className="rounded-card border border-neutral-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <FileText className="size-5 shrink-0 text-neutral-400" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-neutral-800">{picked.file.name}</p>
              <p className="text-xs text-neutral-500">
                {formatBytes(picked.file.size)}
                {pageCount === null ? ' · 读取中…' : ` · ${formatPageCount(pageCount)}`}
              </p>
            </div>
            <Button size="sm" variant="ghost" disabled={busy} onClick={reset}>
              重选
            </Button>
          </div>

          <div className="mt-4 space-y-2">
            <label htmlFor="ranges" className="block text-sm font-medium text-neutral-700">
              页码范围
            </label>
            <input
              id="ranges"
              value={rangeInput}
              disabled={busy}
              onChange={(event) => setRangeInput(event.target.value)}
              placeholder="例如 1-3,5"
              className="h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="text-xs text-neutral-500">
              要拆成几段就写几段，逗号分隔；每段单独生成一个 PDF。
            </p>
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {progress && <Progress done={progress.done} total={progress.total} label="正在拆分" />}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void split()} disabled={busy || pageCount === null}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          开始拆分
        </Button>
        {busy && (
          <Button variant="secondary" onClick={() => cancelJob()}>
            取消
          </Button>
        )}
        {download && (
          <>
            <Button variant="secondary" onClick={() => downloadBlob(download.blob, download.filename)}>
              <Download className="size-4" />
              下载（{formatBytes(download.blob.size)}）
            </Button>
            <Button variant="ghost" onClick={reset}>
              <RotateCcw className="size-4" />
              再处理一个
            </Button>
          </>
        )}
      </div>
    </div>
  )
}