import { Download, FileText, Loader2, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { PageGrid } from '@/components/page-grid'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import {
  cutsForEveryPages,
  fileNameFor,
  toSegments,
  type SplitRange,
} from '@/engines/ops/segments'
import { runJob } from '@/engines/write-client'
import { cn } from '@/lib/cn'
import { downloadBlob } from '@/lib/download'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatBytes, formatPageCount } from '@/lib/format'
import { zipFiles } from '@/lib/zip'

type Mode = 'by-count' | 'custom'

type SplitFile = { name: string; blob: Blob }
type SplitResult = { files: SplitFile[]; zip: { blob: Blob; name: string } | null }

function parsePagesPerFile(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return value >= 1 ? value : null
}

export function SplitTool() {
  const pdf = useSinglePdf()
  const [mode, setMode] = useState<Mode>('by-count')
  const [pagesPerFile, setPagesPerFile] = useState('')
  const [cuts, setCuts] = useState<Set<number>>(new Set())
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<SplitResult | null>(null)

  const total = pdf.pageCount
  const pagesPerFileValue = parsePagesPerFile(pagesPerFile)

  const segments = useMemo<SplitRange[]>(() => {
    if (total === null) return []
    try {
      if (mode === 'by-count') {
        if (pagesPerFileValue === null) return []
        return toSegments(cutsForEveryPages(pagesPerFileValue, total), total)
      }
      return toSegments([...cuts], total)
    } catch {
      return []
    }
  }, [mode, pagesPerFileValue, cuts, total])

  async function handleFiles(files: File[]) {
    setCuts(new Set())
    setResult(null)
    await pdf.pick(files)
  }

  function toggleCut(page: number) {
    setCuts((previous) => {
      const next = new Set(previous)
      if (next.has(page)) next.delete(page)
      else next.add(page)
      return next
    })
    setResult(null)
  }

  function cancel() {
    pdf.cancel()
    setProgress(null)
  }

  function switchMode(next: Mode) {
    setMode(next)
    setResult(null)
  }

  async function split() {
    const { file, data } = pdf
    if (!file || !data || segments.length === 0) return
    setResult(null)
    setProgress({ done: 0, total: segments.length })
    const output = await pdf.run(async () => {
      const job = await runJob(
        {
          op: 'split',
          buffer: data.buffer.slice(0) as ArrayBuffer,
          cuts: segments.map((segment) => segment.from),
          baseName: baseName(file.name),
        },
        (done, jobTotal) => setProgress({ done, total: jobTotal }),
      )
      const files: SplitFile[] = job.files.map((generated) => ({
        name: generated.name,
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
      }))
      const [only] = files
      if (!only) throw new PdfToolError('WORKER_FAILED')
      if (files.length === 1) return { files, zip: null } satisfies SplitResult

      const zipped = await zipFiles(
        job.files.map((generated) => ({
          name: generated.name,
          data: new Uint8Array(generated.buffer),
        })),
      )
      return {
        files,
        zip: {
          blob: new Blob([zipped as BlobPart], { type: 'application/zip' }),
          name: `${baseName(file.name)}-拆分.zip`,
        },
      } satisfies SplitResult
    })
    setProgress(null)
    if (output) setResult(output)
  }

  function reset() {
    pdf.reset()
    setCuts(new Set())
    setPagesPerFile('')
    setResult(null)
    setProgress(null)
    setMode('by-count')
  }

  return (
    <div className="space-y-6">
      <FileDrop
        disabled={pdf.busy}
        hint="拖入一个 PDF，或点下面的按钮选择"
        onFiles={(files) => void handleFiles(files)}
      />

      {pdf.file && pdf.data && total !== null && (
        <section className="rounded-card space-y-4 border border-neutral-200 bg-white p-4">
          <header className="flex items-center gap-3">
            <FileText className="size-5 shrink-0 text-neutral-400" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-neutral-800">{pdf.file.name}</p>
              <p className="text-xs text-neutral-500">
                {formatBytes(pdf.file.size)} · {formatPageCount(total)}
              </p>
            </div>
            <Button size="sm" variant="ghost" disabled={pdf.busy} onClick={reset}>
              重选
            </Button>
          </header>

          <div
            role="group"
            aria-label="拆分方式"
            className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-1"
          >
            <ModeButton
              active={mode === 'by-count'}
              disabled={pdf.busy}
              onClick={() => switchMode('by-count')}
            >
              按页数
            </ModeButton>
            <ModeButton
              active={mode === 'custom'}
              disabled={pdf.busy}
              onClick={() => switchMode('custom')}
            >
              自定义
            </ModeButton>
          </div>

          {mode === 'by-count' ? (
            <div className="space-y-2">
              <label htmlFor="pages-per-file" className="block text-sm font-medium text-neutral-700">
                每份页数
              </label>
              <input
                id="pages-per-file"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={pagesPerFile}
                disabled={pdf.busy}
                onChange={(event) => {
                  setPagesPerFile(event.target.value)
                  setResult(null)
                }}
                placeholder="例如 10"
                className="h-11 w-32 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <p className="text-xs text-neutral-500">
                {pagesPerFileValue === null
                  ? pagesPerFile.trim() === ''
                    ? '每份固定页数顺序切到底，最后一份可以不足。'
                    : '请输入正整数。'
                  : pagesPerFileValue > total
                    ? '每份页数超过总页数，只会生成 1 份。'
                    : '每份固定页数顺序切到底，最后一份可以不足。'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-neutral-500">
                点缩略图左上角的剪刀，标记「这一页开始新的一份」；第 1 页固定是起点。
              </p>
              <PageGrid
                fileKey={pdf.key}
                data={pdf.data}
                pageCount={total}
                cuts={cuts}
                onToggleCut={toggleCut}
              />
            </div>
          )}

          <OutputList segments={segments} base={baseName(pdf.file.name)} />
        </section>
      )}

      {pdf.error && <ErrorNote message={pdf.error} />}

      {progress && <Progress done={progress.done} total={progress.total} label="正在拆分" />}

      {result ? (
        <ResultPanel result={result} onReset={reset} />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void split()} disabled={pdf.busy || segments.length === 0}>
            {pdf.busy ? <Loader2 className="size-4 animate-spin" /> : null}
            开始拆分
          </Button>
          {pdf.busy && (
            <Button variant="secondary" onClick={cancel}>
              取消
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function ModeButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-8 rounded-md px-3 text-sm transition-colors',
        active ? 'bg-white font-medium text-neutral-900 shadow-sm' : 'text-neutral-600 hover:text-neutral-900',
        disabled && 'opacity-50',
      )}
    >
      {children}
    </button>
  )
}

function OutputList({ segments, base }: { segments: SplitRange[]; base: string }) {
  if (segments.length === 0) {
    return <p className="text-sm text-neutral-500">填好每份页数后，这里会列出将要生成的每个文件。</p>
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-neutral-700">将生成 {segments.length} 个文件</p>
      <ul className="max-h-64 space-y-1 overflow-auto rounded-lg border border-neutral-100 bg-neutral-50/60 p-2">
        {segments.map((segment, index) => (
          <li
            key={segment.from}
            className="flex items-center gap-3 rounded-md bg-white px-2 py-1.5 text-xs"
          >
            <span className="w-12 shrink-0 text-neutral-500">第 {index + 1} 份</span>
            <span className="shrink-0 tabular-nums text-neutral-700">
              {segment.from === segment.to
                ? `第 ${segment.from} 页`
                : `第 ${segment.from}–${segment.to} 页`}
            </span>
            <span className="shrink-0 text-neutral-400">{segment.to - segment.from + 1} 页</span>
            <span className="min-w-0 flex-1 truncate text-right text-neutral-500">
              {fileNameFor(base, segment)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ResultPanel({ result, onReset }: { result: SplitResult; onReset: () => void }) {
  const [single] = result.files
  const zip = result.zip

  return (
    <section className="rounded-card space-y-3 border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        {zip ? (
          <Button variant="secondary" onClick={() => downloadBlob(zip.blob, zip.name)}>
            <Download className="size-4" />
            下载全部（ZIP，{formatBytes(zip.blob.size)}）
          </Button>
        ) : single ? (
          <Button variant="secondary" onClick={() => downloadBlob(single.blob, single.name)}>
            <Download className="size-4" />
            下载（{formatBytes(single.blob.size)}）
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onReset}>
          <RotateCcw className="size-4" />
          再处理一个
        </Button>
      </div>

      {result.files.length > 1 && (
        <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-100">
          {result.files.map((file) => (
            <li key={file.name} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm text-neutral-700">{file.name}</span>
              <span className="shrink-0 text-xs text-neutral-400">
                {formatBytes(file.blob.size)}
              </span>
              <Button size="sm" variant="ghost" onClick={() => downloadBlob(file.blob, file.name)}>
                下载
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}