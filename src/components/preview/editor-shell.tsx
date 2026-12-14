import { useState, type ReactNode } from 'react'
import { DownloadBar } from '@/components/download-bar'
import { ErrorNote } from '@/components/error-note'
import { FileDrop } from '@/components/file-drop'
import { PageCanvas } from '@/components/preview/page-canvas'
import { OverlayLayer } from '@/components/preview/overlay-layer'
import { PageStrip } from '@/components/preview/page-strip'
import { resolvePages, type PageSelection } from '@/components/preview/selection'
import { Progress } from '@/components/progress'
import { Button } from '@/components/ui/button'
import type { SinglePdf } from '@/components/use-single-pdf'
import { elementDisplayBox, type Overlay, type PageGeometry } from '@/engines/ops/layout'
import { formatPageCount } from '@/lib/format'

type EditorShellProps = {
  pdf: SinglePdf
  overlay: Overlay
  image?: Uint8Array | null | undefined
  /** 导出按钮是否可用（未签名、空文本时禁用）。 */
  ready: boolean
  exportLabel: string
  panel: ReactNode
  onExport: (pages: number[]) => void
  onDrag: (deltaXPt: number, deltaYPt: number) => void
  onResize?: ((widthPt: number, geometry: PageGeometry) => void) | undefined
  onRotate?: ((angle: number) => void) | undefined
  result: { blob: Blob; filename: string } | null
  onResetResult: () => void
  progress?: { done: number; total: number } | null | undefined
}

/**
 * 三个工具共用的编辑器：选文件 → 当前页预览 → 拖拽层 → 页范围 → 控件面板 → 导出。
 * 只管交互骨架与状态，元素语义留给各工具。
 */
export function EditorShell({
  pdf,
  overlay,
  image,
  ready,
  exportLabel,
  panel,
  onExport,
  onDrag,
  onResize,
  onRotate,
  result,
  onResetResult,
  progress,
}: EditorShellProps) {
  const [current, setCurrent] = useState(1)
  const [selection, setSelection] = useState<PageSelection>({ mode: 'all', pages: [] })
  const [lastKey, setLastKey] = useState(pdf.key)
  const pageCount = pdf.pageCount ?? 0

  // 换文件时页数变了，回到第 1 页、页范围归「全部」（D17）。
  if (pdf.key !== lastKey) {
    setLastKey(pdf.key)
    setCurrent(1)
    setSelection({ mode: 'all', pages: [] })
  }

  const pages = resolvePages(selection, pageCount, current)
  const indexInRange = pages.indexOf(current - 1)
  const position = { index: indexInRange >= 0 ? indexInRange : 0, count: Math.max(pages.length, 1) }

  return (
    <div className="space-y-5">
      <FileDrop
        disabled={pdf.busy}
        hint="拖入一个 PDF，或点下面的按钮选择"
        onFiles={(files) => void pdf.pick(files)}
      />

      {pdf.file && pdf.data && pageCount > 0 && (
        <p className="text-sm text-neutral-600">
          {pdf.file.name} · {formatPageCount(pageCount)}
        </p>
      )}

      {pdf.file && pdf.data && pageCount > 0 && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-3">
              <PageCanvas
                fileKey={pdf.key}
                data={pdf.data}
                page={current}
                overlay={overlay}
                position={position}
                image={image ?? null}
              >
                {({ geometry, pxPerPt }) => (
                  <OverlayLayer
                    geometry={geometry}
                    pxPerPt={pxPerPt}
                    box={elementDisplayBox(overlay, geometry, position)}
                    onDrag={onDrag}
                    onResize={onResize}
                    onRotate={onRotate}
                  />
                )}
              </PageCanvas>
              <PageStrip
                fileKey={pdf.key}
                data={pdf.data}
                pageCount={pageCount}
                current={current}
                onSelect={setCurrent}
                selection={selection}
                onSelectionChange={setSelection}
                disabled={pdf.busy}
              />
            </div>
            <aside className="space-y-4">{panel}</aside>
          </div>

          {pdf.error && <ErrorNote message={pdf.error} />}
          {progress && <Progress done={progress.done} total={progress.total} label="正在处理" />}

          {pages.length === 0 ? (
            <p className="text-sm text-amber-700">请至少勾选一页。</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabled={pdf.busy || !ready}
                onClick={() => onExport(pages)}
              >
                {exportLabel}
              </Button>
              {result && (
                <DownloadBar
                  blob={result.blob}
                  filename={result.filename}
                  onReset={onResetResult}
                  resetLabel="再处理一个"
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}