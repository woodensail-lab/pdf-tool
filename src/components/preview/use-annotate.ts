import { useState } from 'react'
import type { SinglePdf } from '@/components/use-single-pdf'
import type { Overlay } from '@/engines/ops/layout'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'

export type AnnotateResult = { blob: Blob; filename: string }

/** 三个工具共用的导出流程：选中页 + 布局模型 → 写入 Worker → 可下载的 Blob。 */
export function useAnnotate(pdf: SinglePdf) {
  const [result, setResult] = useState<AnnotateResult | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  async function submit(
    pages: number[],
    overlay: Overlay,
    image: Uint8Array | null,
    outputName: string,
  ): Promise<void> {
    const { file, data } = pdf
    if (!file || !data || pages.length === 0) return
    setResult(null)
    setProgress({ done: 0, total: pages.length })

    const output = await pdf.run(async () => {
      const job = await runJob(
        {
          op: 'annotate',
          buffer: data.buffer.slice(0) as ArrayBuffer,
          pages,
          overlay,
          image: image ? (image.buffer.slice(0) as ArrayBuffer) : null,
          outputName,
        },
        (done, total) => setProgress({ done, total }),
      )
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

  return { result, progress, submit, reset: () => setResult(null) }
}