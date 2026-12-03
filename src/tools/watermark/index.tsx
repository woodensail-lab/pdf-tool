import { useEffect, useState } from 'react'
import { EditorShell } from '@/components/preview/editor-shell'
import { useAnnotate } from '@/components/preview/use-annotate'
import { useSinglePdf } from '@/components/use-single-pdf'
import type { Overlay, Renderable } from '@/engines/ops/layout'
import { textToPng } from '@/lib/canvas'
import { baseName } from '@/lib/format'
import { pngSize } from '@/lib/image'

type TiledPng = { key: string; bytes: Uint8Array; width: number; height: number }

export function WatermarkTool() {
  const pdf = useSinglePdf()
  const annotate = useAnnotate(pdf)
  const [text, setText] = useState('机密')
  const [fontSize, setFontSize] = useState(36)
  const [angle, setAngle] = useState(45)
  const [opacity, setOpacity] = useState(0.18)
  const [gapX, setGapX] = useState(40)
  const [gapY, setGapY] = useState(100)
  const [color, setColor] = useState('#111111')
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [png, setPng] = useState<TiledPng | null>(null)

  const trimmed = text.trim()
  const needsImage = /[^\p{ASCII}]/u.test(trimmed)
  // 只认与当前参数匹配的那张 PNG，参数一变就当作没有，避免用旧图。
  const pngKey = `${trimmed}|${color}|${fontSize}`
  const activePng = png && png.key === pngKey ? png : null

  // 中文无法用标准字体绘制，先在主线程渲染成 PNG 再平铺；预览与导出用的是同一张图。
  useEffect(() => {
    if (!/[^\p{ASCII}]/u.test(trimmed)) return
    let cancelled = false
    textToPng(trimmed, { fontSize: Math.max(48, fontSize * 2), color, padding: 8 })
      .then(async (bytes) => {
        const size = await pngSize(bytes)
        if (!cancelled) setPng({ key: pngKey, bytes, width: size.width, height: size.height })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [trimmed, fontSize, color, pngKey])

  const render: Renderable = activePng
    ? { kind: 'image', widthPt: activePng.width / 2, heightPt: activePng.height / 2, opacity }
    : { kind: 'text', text: trimmed, font: 'helvetica-bold', sizePt: fontSize, color, opacity }

  const overlay: Overlay = {
    kind: 'tiled',
    render,
    tile: {
      offsetXPt: offset.x,
      offsetYPt: offset.y,
      gapXPt: gapX,
      gapYPt: gapY,
      angle,
    },
  }

  const ready = trimmed.length > 0 && (!needsImage || activePng !== null)

  const panel = (
    <section className="rounded-card space-y-4 border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-medium text-neutral-700">水印样式</h2>

      <label className="block space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">文字</span>
        <input
          value={text}
          maxLength={40}
          onChange={(event) => setText(event.target.value)}
          className="h-10 w-full rounded-lg border border-neutral-200 px-3"
          placeholder="例如：机密 / 仅供内部使用"
        />
      </label>

      <Range label="字号" value={fontSize} min={12} max={72} unit="pt" onChange={setFontSize} />
      <Range label="倾斜" value={angle} min={0} max={90} unit="°" onChange={setAngle} />
      <Range
        label="不透明度"
        value={Math.round(opacity * 100)}
        min={5}
        max={60}
        unit="%"
        onChange={(value) => setOpacity(value / 100)}
      />
      <Range label="水平间距" value={gapX} min={0} max={300} unit="pt" onChange={setGapX} />
      <Range label="垂直间距" value={gapY} min={0} max={400} unit="pt" onChange={setGapY} />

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
        在预览上拖动可以平移整片水印。纯英文用矢量文字（可选中），含中文时改为图片。
      </p>
    </section>
  )

  return (
    <EditorShell
      pdf={pdf}
      overlay={overlay}
      image={activePng?.bytes ?? null}
      ready={ready}
      exportLabel="添加水印"
      panel={panel}
      onDrag={(dx, dy) => setOffset((previous) => ({ x: previous.x + dx, y: previous.y + dy }))}
      result={annotate.result}
      onResetResult={annotate.reset}
      progress={annotate.progress}
      onExport={(pages) =>
        void annotate.submit(
          pages,
          overlay,
          activePng?.bytes ?? null,
          `${baseName(pdf.file?.name ?? 'document')}-水印.pdf`,
        )
      }
    />
  )
}

type RangeProps = {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}

function Range({ label, value, min, max, unit, onChange }: RangeProps) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="flex items-center justify-between font-medium text-neutral-700">
        {label}
        <span className="tabular-nums text-neutral-500">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full"
      />
    </label>
  )
}