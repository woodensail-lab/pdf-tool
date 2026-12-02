import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import type { RasterPayload } from '@/engines/protocol'
import { renderPageAsJpeg } from '@/engines/render'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatBytes, formatPageCount } from '@/lib/format'

const LEVELS = [
  { label: '小（清晰度最低，体积最小）', scale: 1.33, quality: 0.5 },
  { label: '中（推荐）', scale: 2, quality: 0.7 },
  { label: '高（接近原图）', scale: 2.5, quality: 0.85 },
]

export function CompressTool() {
  const pdf = useSinglePdf()
  const [levelIndex, setLevelIndex] = useState(1)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function compress() {
    const { file, data, pageCount, key } = pdf
    if (!file || !data || pageCount === null) return
    const level = LEVELS[levelIndex]
    if (!level) return

    setProgress({ done: 0, total: pageCount })
    const output = await pdf.run(async () => {
      const pages: RasterPayload[] = []
      for (let page = 1; page <= pageCount; page += 1) {
        const rendered = await renderPageAsJpeg(key, data, page, {
          scale: level.scale,
          quality: level.quality,
        })
        pages.push({
          buffer: rendered.bytes.buffer.slice(0) as ArrayBuffer,
          widthPt: rendered.widthPt,
          heightPt: rendered.heightPt,
        })
        setProgress({ done: page, total: pageCount })
      }
      const job = await runJob({ op: 'assemble-images', pages, baseName: baseName(file.name) })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: generated.name,
      }
    })
    setProgress(null)
    if (output) setResult(output)
  }

  const ratio = result && pdf.file ? Math.round((result.blob.size / pdf.file.size) * 100) : null

  return (
    <div className="space-y-6">
      <FileDrop
        disabled={pdf.busy}
        hint="拖入一个 PDF，或点下面的按钮选择"
        onFiles={(files) => void handleFiles(files)}
      />

      {pdf.file && pdf.pageCount !== null && (
        <p className="text-sm text-neutral-600">
          {pdf.file.name} · {formatPageCount(pdf.pageCount)} · {formatBytes(pdf.file.size)}
        </p>
      )}

      <label className="block space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">压缩强度</span>
        <select
          value={levelIndex}
          onChange={(event) => setLevelIndex(Number(event.target.value))}
          className="h-11 w-full rounded-lg border border-neutral-200 px-3 sm:w-auto"
        >
          {LEVELS.map((level, index) => (
            <option key={level.label} value={index}>
              {level.label}
            </option>
          ))}
        </select>
      </label>

      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
        压缩会把每页重新渲染成图片：扫描件效果最明显，纯文字 PDF 可能变大，且文字将无法再选中。原文件不会被改动。
      </p>

      {pdf.error && <ErrorNote message={pdf.error} />}
      {progress && <Progress done={progress.done} total={progress.total} label="正在压缩" />}

      <Button disabled={pdf.busy || !pdf.file} onClick={() => void compress()}>
        开始压缩
      </Button>

      {result && ratio !== null && (
        <div className="space-y-3">
          <p className="text-sm text-neutral-600">
            原始 {formatBytes(pdf.file?.size ?? 0)} → 输出 {formatBytes(result.blob.size)}
            {ratio < 100 ? `，减少 ${100 - ratio}%` : `，增大 ${ratio - 100}%`}
          </p>
          <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />
        </div>
      )}
    </div>
  )
}