import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { PageGrid } from '@/components/page-grid'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'

export function ExtractPagesTool() {
  const pdf = useSinglePdf()
  const [selected, setSelected] = useState<Set<number>>(new Set())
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

  async function extract() {
    const { file, data } = pdf
    if (!file || !data) return
    const output = await pdf.run(async () => {
      const job = await runJob({
        op: 'extract-pages',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        pages: [...selected],
        baseName: baseName(file.name),
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: generated.name,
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
          <header className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
            <span className="truncate">
              {pdf.file.name} · {formatPageCount(pdf.pageCount)}
            </span>
            <div className="flex gap-3 text-sm">
              <button
                type="button"
                className="text-neutral-500 hover:text-neutral-800"
                onClick={() => setSelected(new Set(Array.from({ length: pdf.pageCount ?? 0 }, (_, i) => i + 1)))}
              >
                全选
              </button>
              <button
                type="button"
                className="text-neutral-500 hover:text-neutral-800"
                onClick={() => setSelected(new Set())}
              >
                清空
              </button>
            </div>
          </header>
          <PageGrid
            fileKey={pdf.key}
            data={pdf.data}
            pageCount={pdf.pageCount}
            selected={selected}
            onToggle={toggle}
          />
        </section>
      )}

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || selected.size === 0} onClick={() => void extract()}>
        提取选中的 {selected.size} 页
      </Button>

      {result && (
        <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />
      )}
    </div>
  )
}