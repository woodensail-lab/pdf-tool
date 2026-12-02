import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import type { NumberPosition } from '@/engines/ops/page-numbers'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'

const POSITIONS: { value: NumberPosition; label: string }[] = [
  { value: 'bottom-center', label: '页脚居中' },
  { value: 'bottom-right', label: '页脚右侧' },
  { value: 'top-center', label: '页眉居中' },
]

export function PageNumbersTool() {
  const pdf = useSinglePdf()
  const [position, setPosition] = useState<NumberPosition>('bottom-center')
  const [startAt, setStartAt] = useState(1)
  const [fontSize, setFontSize] = useState(10)
  const [format, setFormat] = useState<'n' | 'n-of-total'>('n')
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function apply() {
    const { file, data } = pdf
    if (!file || !data) return
    const output = await pdf.run(async () => {
      const job = await runJob({
        op: 'page-numbers',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        position,
        startAt,
        fontSize,
        format,
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-页码.pdf`,
      }
    })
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
          <span className="block font-medium text-neutral-700">位置</span>
          <select
            value={position}
            disabled={pdf.busy}
            onChange={(event) => setPosition(event.target.value as NumberPosition)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {POSITIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">格式</span>
          <select
            value={format}
            disabled={pdf.busy}
            onChange={(event) => setFormat(event.target.value as 'n' | 'n-of-total')}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value="n">1</option>
            <option value="n-of-total">1 / 10</option>
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">起始页码</span>
          <input
            type="number"
            min={1}
            max={9999}
            value={startAt}
            disabled={pdf.busy}
            onChange={(event) => setStartAt(Math.max(1, Number(event.target.value) || 1))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">字号</span>
          <select
            value={fontSize}
            disabled={pdf.busy}
            onChange={(event) => setFontSize(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {[8, 10, 12, 14].map((value) => (
              <option key={value} value={value}>
                {value} pt
              </option>
            ))}
          </select>
        </label>
      </div>

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || !pdf.file} onClick={() => void apply()}>
        添加页码
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}