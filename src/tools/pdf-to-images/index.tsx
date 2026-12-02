import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { renderPageImage } from '@/engines/render'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'
import { zipFiles } from '@/lib/zip'

type ImageFormat = 'image/jpeg' | 'image/png'

const SCALES = [
  { label: '标准（约 96 DPI）', value: 1.33 },
  { label: '高清（约 144 DPI）', value: 2 },
  { label: '超清（约 216 DPI）', value: 3 },
]

export function PdfToImagesTool() {
  const pdf = useSinglePdf()
  const [format, setFormat] = useState<ImageFormat>('image/jpeg')
  const [scale, setScale] = useState(2)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function convert() {
    const { file, data, pageCount, key } = pdf
    if (!file || !data || pageCount === null) return
    setProgress({ done: 0, total: pageCount })

    const output = await pdf.run(async () => {
      const extension = format === 'image/png' ? 'png' : 'jpg'
      const base = baseName(file.name)
      const entries: { name: string; data: Uint8Array }[] = []

      for (let page = 1; page <= pageCount; page += 1) {
        const rendered = await renderPageImage(key, data, page, { scale, type: format })
        entries.push({
          name: `${base}-p${page}.${extension}`,
          data: new Uint8Array(await rendered.blob.arrayBuffer()),
        })
        setProgress({ done: page, total: pageCount })
      }

      if (entries.length === 1) {
        const only = entries[0]
        if (!only) throw new PdfToolError('WORKER_FAILED')
        return {
          blob: new Blob([only.data as BlobPart], { type: format }),
          filename: only.name,
        }
      }

      const zipped = await zipFiles(entries)
      return {
        blob: new Blob([zipped as BlobPart], { type: 'application/zip' }),
        filename: `${base}-图片.zip`,
      }
    })

    setProgress(null)
    if (output) setResult(output)
  }

  return (
    <div className="space-y-6">
      <FileDrop
        disabled={pdf.busy}
        hint="拖入一个 PDF，或点下面的按钮选择"
        onFiles={(files) => void handleFiles(files)}
      />

      {pdf.file && pdf.pageCount !== null && (
        <p className="text-sm text-neutral-600">
          {pdf.file.name} · {formatPageCount(pdf.pageCount)}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">图片格式</span>
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as ImageFormat)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value="image/jpeg">JPG（体积小）</option>
            <option value="image/png">PNG（无损）</option>
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">清晰度</span>
          <select
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {SCALES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {pdf.error && <ErrorNote message={pdf.error} />}
      {progress && <Progress done={progress.done} total={progress.total} label="正在导出图片" />}

      <Button disabled={pdf.busy || !pdf.file} onClick={() => void convert()}>
        导出为图片
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}