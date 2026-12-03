import { Scissors } from 'lucide-react'
import { useMemo } from 'react'
import { useThumbnail } from '@/components/use-thumbnail'
import { cn } from '@/lib/cn'

type PageGridProps = {
  fileKey: string
  data: Uint8Array
  pageCount: number
  selected?: Set<number>
  onToggle?: (page: number) => void
  /** 仅用于预览的旋转角度（顺时针），不会改动文件。 */
  angles?: Record<number, number>
  /** 切点：这些页开始新的一份。给了它就是切点模式，页面本身不再响应点选。 */
  cuts?: Set<number>
  onToggleCut?: (page: number) => void
}

export function PageGrid({ fileKey, data, pageCount, selected, onToggle, angles, cuts, onToggleCut }: PageGridProps) {
  const pages = useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount],
  )
  const mode = onToggleCut ? 'cut' : onToggle ? 'select' : 'view'

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {pages.map((page) => (
        <PageTile
          key={page}
          fileKey={fileKey}
          data={data}
          page={page}
          mode={mode}
          selected={selected?.has(page) ?? false}
          isCut={cuts?.has(page) ?? false}
          onToggle={onToggle}
          onToggleCut={onToggleCut}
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
  mode: 'view' | 'select' | 'cut'
  selected: boolean
  isCut: boolean
  onToggle?: ((page: number) => void) | undefined
  onToggleCut?: ((page: number) => void) | undefined
  angle: number
}

function PageTile({ fileKey, data, page, mode, selected, isCut, onToggle, onToggleCut, angle }: PageTileProps) {
  const { ref, url, failed } = useThumbnail(fileKey, data, page)

  const media = (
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
  )

  const pageBadge = (
    <span
      className={cn(
        'absolute bottom-1 right-1 rounded px-1.5 py-0.5 text-[11px] tabular-nums',
        selected ? 'bg-blue-600 text-white' : 'bg-white/85 text-neutral-600',
      )}
    >
      {page}
    </span>
  )

  if (mode === 'cut') {
    return (
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden rounded-lg border bg-white transition-colors',
          isCut ? 'border-blue-500 ring-2 ring-blue-200' : 'border-neutral-200',
        )}
      >
        {media}
        {pageBadge}
        {page === 1 ? (
          <span className="absolute left-1 top-1 rounded bg-blue-600 px-1.5 py-0.5 text-[11px] font-medium text-white">
            起点
          </span>
        ) : (
          <button
            type="button"
            aria-pressed={isCut}
            aria-label={`第 ${page} 页开始新的一份`}
            title={isCut ? `从第 ${page} 页起已是新的一份，点击取消` : `从第 ${page} 页起开始新的一份`}
            onClick={() => onToggleCut?.(page)}
            className={cn(
              'absolute left-1 top-1 flex size-7 items-center justify-center rounded-md border transition-colors',
              isCut
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-neutral-200 bg-white/90 text-neutral-500 hover:bg-white hover:text-neutral-800',
            )}
          >
            <Scissors className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
    )
  }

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
      {media}
      {pageBadge}
    </button>
  )
}