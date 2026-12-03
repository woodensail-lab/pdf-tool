import { Check } from 'lucide-react'
import { PAGE_MODES, resolvePages, type PageSelection } from '@/components/preview/selection'
import { useThumbnail } from '@/components/use-thumbnail'
import { cn } from '@/lib/cn'

type PageStripProps = {
  fileKey: string
  data: Uint8Array
  pageCount: number
  current: number
  onSelect: (page: number) => void
  selection: PageSelection
  onSelectionChange: (next: PageSelection) => void
  disabled?: boolean
}

/** 底部缩略图条：切页 + 页范围多选，两个职责同一处。 */
export function PageStrip({
  fileKey,
  data,
  pageCount,
  current,
  onSelect,
  selection,
  onSelectionChange,
  disabled = false,
}: PageStripProps) {
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)

  function togglePage(page: number) {
    const present = selection.pages.includes(page)
    const next = present
      ? selection.pages.filter((item) => item !== page)
      : [...selection.pages, page].sort((a, b) => a - b)
    onSelectionChange({ mode: 'custom', pages: next })
  }

  function pickMode(mode: PageSelection['mode']) {
    if (mode === 'custom') {
      onSelectionChange({ mode, pages: selection.pages.length > 0 ? selection.pages : [current] })
      return
    }
    onSelectionChange({ mode, pages: selection.pages })
  }

  const summary =
    selection.mode === 'all'
      ? `将作用于全部 ${pageCount} 页`
      : selection.mode === 'current'
        ? `只作用于第 ${current} 页`
        : `已选 ${resolvePages(selection, pageCount, current).length} 页`

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="inline-flex overflow-hidden rounded-lg border border-neutral-200">
          {PAGE_MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              disabled={disabled}
              aria-pressed={selection.mode === mode.value}
              onClick={() => pickMode(mode.value)}
              className={cn(
                'px-3 py-1.5 transition-colors',
                selection.mode === mode.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-neutral-600 hover:bg-neutral-50',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-neutral-500">{summary}</span>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {pages.map((page) => (
          <PageChip
            key={page}
            fileKey={fileKey}
            data={data}
            page={page}
            current={page === current}
            checkable={selection.mode === 'custom'}
            checked={selection.pages.includes(page)}
            disabled={disabled}
            onSelect={onSelect}
            onToggle={togglePage}
          />
        ))}
      </div>
    </div>
  )
}

type PageChipProps = {
  fileKey: string
  data: Uint8Array
  page: number
  current: boolean
  checkable: boolean
  checked: boolean
  disabled: boolean
  onSelect: (page: number) => void
  onToggle: (page: number) => void
}

function PageChip({
  fileKey,
  data,
  page,
  current,
  checkable,
  checked,
  disabled,
  onSelect,
  onToggle,
}: PageChipProps) {
  const { ref, url, failed } = useThumbnail(fileKey, data, page)

  return (
    <div className="relative shrink-0">
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-current={current ? 'page' : undefined}
        aria-label={`第 ${page} 页`}
        onClick={() => onSelect(page)}
        className={cn(
          'block w-16 overflow-hidden rounded-md border bg-white transition-colors',
          current ? 'border-blue-500 ring-2 ring-blue-200' : 'border-neutral-200 hover:border-blue-300',
        )}
      >
        <span className="flex aspect-[3/4] items-center justify-center bg-neutral-100">
          {url ? (
            <img src={url} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-[10px] text-neutral-400">{failed ? '×' : '…'}</span>
          )}
        </span>
        <span className="block py-0.5 text-center text-[11px] tabular-nums text-neutral-600">
          {page}
        </span>
      </button>
      {checkable && (
        <button
          type="button"
          disabled={disabled}
          aria-pressed={checked}
          aria-label={checked ? `取消第 ${page} 页` : `选择第 ${page} 页`}
          onClick={() => onToggle(page)}
          className={cn(
            'absolute left-1 top-1 flex size-5 items-center justify-center rounded border transition-colors',
            checked
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-neutral-300 bg-white/90 text-transparent hover:text-neutral-400',
          )}
        >
          <Check className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  )
}