import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { runJob } from '@/engines/write-client'
import { textToPng } from '@/lib/canvas'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'

const ANGLES = [0, 30, 45]

export function WatermarkTool() {
  const pdf = useSinglePdf()
  const [text, setText] = useState('机密')
  const [opacity, setOpacity] = useState(0.18)
  const [angle, setAngle] = useState(45)
  const [size, setSize] = useState(36)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function apply() {
    const { file, data } = pdf
    if (!file || !data || text.trim().length === 0) return
    const finalText = text.trim()

    const output = await pdf.run(async () => {
      const buffer = data.buffer.slice(0) as ArrayBuffer
      const job = /[^\p{ASCII}]/u.test(finalText)
        ? await runJob({
            op: 'image-watermark',
            buffer,
            image: (await textToPng(finalText, {
              fontSize: Math.max(48, size * 2),
              color: '#111111',
              padding: 8,
            })).buffer.slice(0) as ArrayBuffer,
            opacity,
            angle,
            scale: 0.6,
          })
        : await runJob({ op: 'text-watermark', buffer, text: finalText, opacity, angle, size })

      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-水印.pdf`,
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
        <label className="space-y-2 text-sm sm:col-span-2">
          <span className="block font-medium text-neutral-700">水印文字</span>
          <input
            value={text}
            maxLength={40}
            disabled={pdf.busy}
            onChange={(event) => setText(event.target.value)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
            placeholder="例如：机密 / 仅供内部使用"
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">不透明度 {Math.round(opacity * 100)}%</span>
          <input
            type="range"
            min={5}
            max={60}
            value={Math.round(opacity * 100)}
            disabled={pdf.busy}
            onChange={(event) => setOpacity(Number(event.target.value) / 100)}
            className="w-full"
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">倾斜角度</span>
          <select
            value={angle}
            disabled={pdf.busy}
            onChange={(event) => setAngle(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {ANGLES.map((value) => (
              <option key={value} value={value}>
                {value}°
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">字号</span>
          <select
            value={size}
            disabled={pdf.busy}
            onChange={(event) => setSize(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {[24, 36, 48, 64].map((value) => (
              <option key={value} value={value}>
                {value} pt
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-xs text-neutral-500">
        纯英文水印以矢量文字嵌入，可选中；含中文时改用图片嵌入，保证显示正确但不可选中。
      </p>

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || !pdf.file || text.trim().length === 0} onClick={() => void apply()}>
        添加水印
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}