import { useState } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { useSinglePdf } from '@/components/use-single-pdf'
import { runJob } from '@/engines/write-client'
import { PdfToolError } from '@/lib/errors'
import { baseName, formatPageCount } from '@/lib/format'

export function EncryptTool() {
  const pdf = useSinglePdf()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)

  async function handleFiles(files: File[]) {
    setResult(null)
    await pdf.pick(files)
  }

  async function encrypt() {
    const { file, data } = pdf
    if (!file || !data) return
    if (password.length < 4) {
      pdf.fail('密码至少 4 位。')
      return
    }
    if (password !== confirm) {
      pdf.fail('两次输入的密码不一致。')
      return
    }

    const output = await pdf.run(async () => {
      const job = await runJob({
        op: 'encrypt',
        buffer: data.buffer.slice(0) as ArrayBuffer,
        userPassword: password,
        ownerPassword: password,
      })
      const generated = job.files[0]
      if (!generated) throw new PdfToolError('WORKER_FAILED')
      return {
        blob: new Blob([generated.buffer], { type: 'application/pdf' }),
        filename: `${baseName(file.name)}-已加密.pdf`,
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
          <span className="block font-medium text-neutral-700">打开密码</span>
          <input
            type="password"
            value={password}
            disabled={pdf.busy}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
            placeholder="至少 4 位"
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="block font-medium text-neutral-700">确认密码</span>
          <input
            type="password"
            value={confirm}
            disabled={pdf.busy}
            onChange={(event) => setConfirm(event.target.value)}
            className="h-11 w-full rounded-lg border border-neutral-200 px-3"
          />
        </label>
      </div>

      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
        采用 AES-256 加密。密码不会离开本机，但请务必自己记住——忘记密码将无法恢复。
      </p>

      {pdf.error && <ErrorNote message={pdf.error} />}

      <Button disabled={pdf.busy || !pdf.file} onClick={() => void encrypt()}>
        加密文件
      </Button>

      {result && <DownloadBar blob={result.blob} filename={result.filename} onReset={() => setResult(null)} resetLabel="继续处理" />}
    </div>
  )
}