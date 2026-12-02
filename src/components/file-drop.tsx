import { Upload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { cn } from '@/lib/cn'

type FileDropProps = {
  onFiles: (files: File[]) => void
  multiple?: boolean
  disabled?: boolean
  hint: string
}

export function FileDrop({ onFiles, multiple = false, disabled = false, hint }: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const emit = (files: FileList | null) => {
    if (!files || files.length === 0) return
    onFiles(Array.from(files))
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    emit(event.dataTransfer.files)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'rounded-card border-2 border-dashed border-neutral-300 bg-white px-6 py-10 text-center transition-colors',
        dragging && 'border-blue-500 bg-blue-50',
        disabled && 'opacity-60',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          emit(event.target.files)
          event.target.value = ''
        }}
      />
      <Upload className="mx-auto size-8 text-neutral-400" aria-hidden />
      <p className="mt-3 text-sm text-neutral-700">{hint}</p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="mt-4 h-11 rounded-lg border border-neutral-200 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
      >
        选择文件
      </button>
      <p className="mt-3 text-xs text-neutral-500">文件不会离开你的设备</p>
    </div>
  )
}