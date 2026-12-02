import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName } from '@/lib/format'

export function DecryptTool() {
  const pdf = useSinglePdf()
  const [password, setPassword] = useState('')
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function decrypt() {
    const { file, data } = pdf
    if (!file || !data) return
    const output = await pdf.run(async () => {
      const job = await runJob({
        op: 'decrypt',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        password,
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-已解密.pdf`,
      }
    })
    if (output) setResult(output)
  }

  return (
    <div className="space-y-6">
      <FileDrop
        disabled={pdf.busy}
        hint="拖入一个加密的 PDF，或点下面的按钮选择"
        onFiles={(files) => void handleFiles(files)}
      />

      {pdf.file && <p className="truncate text-sm text-neutral-600">{pdf.file.name}</p>}

      <label className="block space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">打开密码</span>
        <input
          type="password"
          value={password}
          disabled={pdf.busy}
          onChange={(event) => setPassword(event.target.value)}
          className="h-11 w-full rounded-lg border border-neutral-200 px-3 sm:max-w-xs"
          placeholder="输入这份 PDF 的密码"
        />
      </label>

      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
        页面内容会原样保留，但书签、表单域与附件不会带过来。文件只在本机处理，密码不会发送到任何地方。
      </p>

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || !pdf.file || password.length === 0} onClick={() => void decrypt()}>
        解除密码保护
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}