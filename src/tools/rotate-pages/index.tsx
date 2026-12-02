import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { PageGrid } from '@/components/page-grid'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import type { RotationAngle } from '@/engines/ops/pages'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName } from '@/lib/format'

const ANGLES: RotationAngle[] = [90, 180, 270]

export function RotatePagesTool() {
  const pdf = useSinglePdf()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [angle, setAngle] = useState<RotationAngle>(90)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  function toggle(page: number) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(page)) next.delete(page)
      else next.add(page)
      return next
    })
    setResult(null)
  }

  async function handleFiles(files: File[]) {
    setSelected(new Set())
    setResult(null)
    await pdf.pick(files)
  }

  async function rotate(scope: 'selected' | 'all') {
    const { file, data, pageCount } = pdf
    if (!file || !data || pageCount === null) return
    const pages = scope === 'all' ? null : [...selected]
    const output = await pdf.run(async () => {
      const job = await runJob({
        op: 'rotate-pages',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        pages,
        angle,
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-旋转${angle}度.pdf`,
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

      {pdf.file && pdf.data && pdf.pageCount !== null && (
        <section className="rounded-card space-y-4 border border-neutral-200 bg-white p-4">
          <header className="flex flex-wrap items-center gap-3 text-sm text-neutral-600">
            <span className="truncate">{pdf.file.name}</span>
            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="angle" className="text-neutral-500">
                旋转角度
              </label>
              <select
                id="angle"
                value={angle}
                onChange={(event) => setAngle(Number(event.target.value) as RotationAngle)}
                className="h-9 rounded-lg border border-neutral-200 px-2 text-sm"
              >
                {ANGLES.map((value) => (
                  <option key={value} value={value}>
                    顺时针 {value}°
                  </option>
                ))}
              </select>
            </div>
          </header>
          <PageGrid
            fileKey={pdf.key}
            data={pdf.data}
            pageCount={pdf.pageCount}
            selected={selected}
            onToggle={toggle}
          />
          <p className="text-xs text-neutral-500">
            点选要旋转的页面；不选则「旋转全部」。
          </p>
        </section>
      )}

      {pdf.error && <ErrorNote message={pdf.error} />}

      <div className="flex flex-wrap gap-3">
        <Button disabled={pdf.busy || selected.size === 0} onClick={() => void rotate('selected')}>
          旋转选中 {selected.size} 页
        </Button>
        <Button variant="secondary" disabled={pdf.busy || !pdf.file} onClick={() => void rotate('all')}>
          旋转全部页
        </Button>
      </div>

      {result && (
        <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />
      )}
    </div>
  )
}