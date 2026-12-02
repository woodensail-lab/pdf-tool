import { useRef, useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { SignaturePad, type SignaturePadHandle } from '@/components/signature-pad'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'
import { imageFileToPng } from '@/lib/image'

const POSITIONS = [
  { value: 'bottom-right', label: '右下角', xPct: 0.78, yPct: 0.12 },
  { value: 'bottom-left', label: '左下角', xPct: 0.22, yPct: 0.12 },
  { value: 'center', label: '页面中央', xPct: 0.5, yPct: 0.5 },
]

export function SignTool() {
  const pdf = useSinglePdf()
  const padRef = useRef<SignaturePadHandle>(null)
  const [uploaded, setUploaded] = useState<Uint8Array | null>(null)
  const [position, setPosition] = useState(POSITIONS[0]?.value ?? 'bottom-right')
  const [onLastPage, setOnLastPage] = useState(true)
  const [widthPct, setWidthPct] = useState(0.28)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function apply() {
    const { file, data } = pdf
    if (!file || !data) return
    const spot = POSITIONS.find((item) => item.value === position) ?? POSITIONS[0]
    if (!spot) return

    const output = await pdf.run(async () => {
      const png = uploaded ?? (await padRef.current?.toPng())
      if (!png) throw new PdfToolError('BAD_RANGE', '请先签名或上传一张签名图片。')
      const job = await runJob({
        op: 'stamp-image',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        image: png.buffer.slice(0) as ArrayBuffer,
        page: onLastPage ? 'last' : 0,
        xPct: spot.xPct,
        yPct: spot.yPct,
        widthPct,
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-已签署.pdf`,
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

      <section className="rounded-card space-y-3 border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-medium text-neutral-700">手写签名</h2>
        <SignaturePad ref={padRef} disabled={pdf.busy} />
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <span>或上传签名图片</span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            disabled={pdf.busy}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              void imageFileToPng(file).then(setUploaded)
            }}
            className="text-xs"
          />
        </label>
        {uploaded && <p className="text-xs text-blue-600">已使用上传的签名图片</p>}
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">位置</span>
          <select
            value={position}
            disabled={pdf.busy}
            onChange={(event) => setPosition(event.target.value)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            {POSITIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">页码</span>
          <select
            value={onLastPage ? 'last' : 'first'}
            disabled={pdf.busy}
            onChange={(event) => setOnLastPage(event.target.value === 'last')}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value="last">最后一页</option>
            <option value="first">第一页</option>
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">大小</span>
          <select
            value={widthPct}
            disabled={pdf.busy}
            onChange={(event) => setWidthPct(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value={0.2}>小</option>
            <option value={0.28}>中</option>
            <option value={0.4}>大</option>
          </select>
        </label>
      </div>

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || !pdf.file} onClick={() => void apply()}>
        签署并下载
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}