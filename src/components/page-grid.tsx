import { useEffect, useMemo, useRef, useState } from 'react'
import { renderThumbnail } from '@/engines/render'
import { cn } from '@/lib/cn'

type PageGridProps = {
  fileKey: string
  data: Uint8Array
  pageCount: number
  selected?: Set<number>
  onToggle?: (page: number) => void
  /** 仅用于预览的旋转角度（顺时针），不会改动文件。 */
  angles?: Record<number, number>
}

export function PageGrid({ fileKey, data, pageCount, selected, onToggle, angles }: PageGridProps) {
  const pages = useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount],
  )

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {pages.map((page) => (
        <PageTile
          key={page}
          fileKey={fileKey}
          data={data}
          page={page}
          selected={selected?.has(page) ?? false}
          onToggle={onToggle}
          angle={angles?.[page] ?? 0}
        />
      ))}
    </div>
  )
}

type PageTileProps = {
  fileKey: string
  data: Uint8Array
  page: number
  selected: boolean
  onToggle?: ((page: number) => void) | undefined
  angle: number
}

function PageTile({ fileKey, data, page, selected, onToggle, angle }: PageTileProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const [visible, setVisible] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || visible) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true)
      },
      { rootMargin: '300px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    renderThumbnail(fileKey, data, page)
      .then((rendered) => {
        if (!cancelled) setUrl(rendered)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [visible, fileKey, data, page])

  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={onToggle ? selected : undefined}
      disabled={!onToggle}
      onClick={() => onToggle?.(page)}
      className={cn(
        'group relative overflow-hidden rounded-lg border bg-white text-left transition-colors',
        onToggle && 'hover:border-blue-400',
        selected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-neutral-200',
      )}
    >
      <span className="flex aspect-[3/4] items-center justify-center bg-neutral-100">
        {url ? (
          <img
            src={url}
            alt={`第 ${page} 页`}
            className="max-h-full max-w-full object-contain transition-transform"
            style={angle ? { transform: `rotate(${angle}deg)` } : undefined}
          />
        ) : (
          <span className="text-xs text-neutral-400">{failed ? '无法预览' : '…'}</span>
        )}
      </span>
      <span
        className={cn(
          'absolute bottom-1 right-1 rounded px-1.5 py-0.5 text-[11px] tabular-nums',
          selected ? 'bg-blue-600 text-white' : 'bg-white/85 text-neutral-600',
        )}
      >
        {page}
      </span>
    </button>
  )
}