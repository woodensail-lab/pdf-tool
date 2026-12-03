import { useState } from 'react'
import { EditorShell } from '@/components/preview/editor-shell'
import { useAnnotate } from '@/components/preview/use-annotate'
import { useSinglePdf } from '@/components/use-single-pdf'
import { nudgePlacement, type Overlay, type Placement } from '@/engines/ops/layout'
import { cn } from '@/lib/cn'
import { baseName } from '@/lib/format'

const DEFAULT_PLACEMENT: Placement = { h: 'center', v: 'bottom', dxPt: 0, dyPt: 16, angle: 0 }

const FORMATS: { value: 'n' | 'n-of-total'; label: string; sample: string }[] = [
  { value: 'n', label: '页码', sample: '1' },
  { value: 'n-of-total', label: '页码 / 总数', sample: '1 / 10' },
]

export function PageNumbersTool() {
  const pdf = useSinglePdf()
  const annotate = useAnnotate(pdf)
  const [format, setFormat] = useState<'n' | 'n-of-total'>('n')
  const [startAt, setStartAt] = useState(1)
  const [fontSize, setFontSize] = useState(10)
  const [color, setColor] = useState('#111111')
  const [placement, setPlacement] = useState<Placement>(DEFAULT_PLACEMENT)

  const overlay: Overlay = {
    kind: 'single',
    render: {
      kind: 'page-number',
      format,
      startAt,
      font: 'helvetica',
      sizePt: fontSize,
      color,
      opacity: 0.75,
    },
    placement,
  }

  const panel = (
    <section className="rounded-card space-y-4 border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-medium text-neutral-700">页码样式</h2>

      <div className="space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">格式</span>
        <div className="flex overflow-hidden rounded-lg border border-neutral-200">
          {FORMATS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={format === option.value}
              onClick={() => setFormat(option.value)}
              className={cn(
                'flex-1 px-3 py-2 tabular-nums transition-colors',
                format === option.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-neutral-600 hover:bg-neutral-50',
              )}
            >
              {option.sample}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">起始页码</span>
        <input
          type="number"
          min={1}
          max={9999}
          value={startAt}
          onChange={(event) => setStartAt(Math.max(1, Number(event.target.value) || 1))}
          className="h-10 w-full rounded-lg border border-neutral-200 px-3"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="flex items-center justify-between font-medium text-neutral-700">
          字号 <span className="tabular-nums text-neutral-500">{fontSize} pt</span>
        </span>
        <input
          type="range"
          min={6}
          max={24}
          step={1}
          value={fontSize}
          onChange={(event) => setFontSize(Number(event.target.value))}
          className="w-full"
        />
      </label>

      <label className="flex items-center justify-between text-sm">
        <span className="font-medium text-neutral-700">颜色</span>
        <input
          type="color"
          value={color}
          onChange={(event) => setColor(event.target.value)}
          className="h-9 w-14 rounded border border-neutral-200 bg-white"
        />
      </label>

      <p className="text-xs text-neutral-500">
        在预览上拖动页码，或用方向键微调（Shift 一次 10pt）。
      </p>
    </section>
  )

  return (
    <EditorShell
      pdf={pdf}
      overlay={overlay}
      ready
      exportLabel="添加页码"
      panel={panel}
      onDrag={(dx, dy) => setPlacement((previous) => nudgePlacement(previous, dx, dy))}
      result={annotate.result}
      onResetResult={annotate.reset}
      progress={annotate.progress}
      onExport={(pages) =>
        void annotate.submit(pages, overlay, null, `${baseName(pdf.file?.name ?? 'document')}-页码.pdf`)
      }
    />
  )
}