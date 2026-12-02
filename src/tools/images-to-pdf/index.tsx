import { ImagePlus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { useTask } from '@/components/use-task'
import type { PageSizeOption } from '@/engines/ops/images'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { formatBytes } from '@/lib/format'
import { isImageFile, prepareImage } from '@/lib/image'

type Item = { key: string; file: File }

export function ImagesToPdfTool() {
  const task = useTask()
  const [items, setItems] = useState<Item[]>([])
  const [pageSize, setPageSize] = useState<PageSizeOption>('a4')
  const [margin, setMargin] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  function addFiles(files: File[]) {
    const images = files.filter(isImageFile)
    if (images.length === 0) {
      task.fail('只支持图片文件（JPG / PNG / WebP）。')
      return
    }
    setItems((previous) => [
      ...previous,
      ...images.map((file) => ({ key: crypto.randomUUID(), file })),
    ])
    setResult(null)
  }

  function remove(key: string) {
    setItems((previous) => previous.filter((item) => item.key !== key))
    setResult(null)
  }

  async function generate() {
    if (items.length === 0) return
    const output = await task.run(async () => {
      const images = await Promise.all(
        items.map(async (item) => {
          const prepared = await prepareImage(item.file)
          return { buffer: prepared.buffer, kind: prepared.kind }
        }),
      )
      const job = await runJob({ op: 'images-to-pdf', images, pageSize, margin })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: '图片合集.pdf',
      }
    })
    if (output) setResult(output)
  }

  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0)

  return (
    <div className="space-y-6">
      <FileDrop
        multiple
        disabled={task.busy}
        hint="拖入图片（JPG / PNG，也支持 WebP），或点下面的按钮选择"
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <section className="rounded-card border border-neutral-200 bg-white">
          <header className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 text-sm text-neutral-600">
            <span>
              {items.length} 张图片 · {formatBytes(totalBytes)}
            </span>
            <button
              type="button"
              className="text-neutral-500 hover:text-neutral-800"
              onClick={() => {
                setItems([])
                setResult(null)
              }}
            >
              清空
            </button>
          </header>
          <ul className="divide-y divide-neutral-100">
            {items.map((item) => (
              <li key={item.key} className="flex items-center gap-3 px-4 py-3">
                <ImagePlus className="size-5 shrink-0 text-neutral-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-800">{item.file.name}</p>
                  <p className="text-xs text-neutral-500">{formatBytes(item.file.size)}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="移除"
                  disabled={task.busy}
                  onClick={() => remove(item.key)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">页面尺寸</span>
          <select
            value={pageSize}
            onChange={(event) => setPageSize(event.target.value as PageSizeOption)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value="a4">A4（按图片方向自动横竖）</option>
            <option value="fit">贴合图片</option>
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">页边距</span>
          <select
            value={margin}
            onChange={(event) => setMargin(Number(event.target.value))}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          >
            <option value={0}>无</option>
            <option value={18}>窄（约 6mm）</option>
            <option value={36}>宽（约 12mm）</option>
          </select>
        </label>
      </div>

      {task.error && <ErrorNote message={task.error} />}

      <Button disabled={task.busy || items.length === 0} onClick={() => void generate()}>
        生成 PDF（{items.length} 页）
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}