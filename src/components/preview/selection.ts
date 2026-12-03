export type PageSelection = {
  mode: 'all' | 'current' | 'custom'
  /** 1 基页号，仅在 custom 下有意义。 */
  pages: number[]
}

export const PAGE_MODES: { value: PageSelection['mode']; label: string }[] = [
  { value: 'all', label: '全部页' },
  { value: 'current', label: '当前页' },
  { value: 'custom', label: '自定义' },
]

/** 页范围 → 0 基页序数组，交给 Worker。 */
export function resolvePages(
  selection: PageSelection,
  pageCount: number,
  current: number,
): number[] {
  if (selection.mode === 'all') return Array.from({ length: pageCount }, (_, index) => index)
  if (selection.mode === 'current') return current >= 1 && current <= pageCount ? [current - 1] : []
  return selection.pages
    .filter((page) => page >= 1 && page <= pageCount)
    .map((page) => page - 1)
    .sort((a, b) => a - b)
}
