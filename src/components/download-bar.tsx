import { Download, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadBlob } from '@/lib/download'
import { formatBytes } from '@/lib/format'

type DownloadBarProps = {
  blob: Blob
  filename: string
  onReset?: () => void
  resetLabel?: string
}

export function DownloadBar({ blob, filename, onReset, resetLabel = '再处理一个' }: DownloadBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" onClick={() => downloadBlob(blob, filename)}>
        <Download className="size-4" />
        下载（{formatBytes(blob.size)}）
      </Button>
      {onReset && (
        <Button variant="ghost" onClick={onReset}>
          <RotateCcw className="size-4" />
          {resetLabel}
        </Button>
      )}
    </div>
  )
}