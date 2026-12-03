import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { layoutPage, toDisplayOps, type Overlay, type PageGeometry, type RangePosition } from '@/engines/ops/layout'
import { renderPageForEdit, type EditPageRender } from '@/engines/render'
import { paintOps } from '@/lib/paint-ops'

export type PageCanvasContext = {
  geometry: PageGeometry
  /** CSS 像素每 pt，拖拽层用它把指针位移换算成纸面尺寸。 */
  pxPerPt: number
}

type PageCanvasProps = {
  fileKey: string
  data: Uint8Array
  page: number
  overlay: Overlay
  position: RangePosition
  image?: Uint8Array | null | undefined
  /** 拖拽层放在同一坐标系里，客户端坐标减去它自己的 rect 即可换算。 */
  children?: (context: PageCanvasContext) => ReactNode
}

/** 当前页的预览：底图 + 叠加层画布 + 工具提供的交互层。 */
export function PageCanvas({
  fileKey,
  data,
  page,
  overlay,
  position,
  image,
  children,
}: PageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [rendered, setRendered] = useState<{
    page: number
    width: number
    result: EditPageRender
  } | null>(null)
  const [failedPage, setFailedPage] = useState<number | null>(null)
  const [decoded, setDecoded] = useState<{ source: Uint8Array; bitmap: ImageBitmap } | null>(null)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    let timer = 0
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setWidth(Math.floor(entry.contentRect.width)), 150)
    })
    observer.observe(element)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    if (width <= 0) return
    let cancelled = false
    renderPageForEdit(fileKey, data, page, width)
      .then((result) => {
        if (cancelled) return
        setRendered({ page, width, result })
        setFailedPage(null)
      })
      .catch(() => {
        if (!cancelled) setFailedPage(page)
      })
    return () => {
      cancelled = true
    }
  }, [fileKey, data, page, width])

  useEffect(() => {
    if (!image) return
    let cancelled = false
    const blob = new Blob([image.slice()], { type: 'image/png' })
    createImageBitmap(blob)
      .then((bitmap) => {
        if (!cancelled) setDecoded({ source: image, bitmap })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [image])

  const render =
    rendered && rendered.page === page && rendered.width === width ? rendered.result : null
  // 预览的平面就是「显示空间」：pdf.js 返回的宽高已经含页面旋转，这里再带 rotate
  // 会让 displaySize() 二次交换宽高，水印只铺到页面的一部分（右侧留白）。
  const geometry = useMemo<PageGeometry | null>(
    () => (render ? { rotate: 0, widthPt: render.widthPt, heightPt: render.heightPt } : null),
    [render],
  )
  const bitmap = image && decoded && decoded.source === image ? decoded.bitmap : null
  const pxPerPt = render && render.widthPt > 0 ? width / render.widthPt : 1

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !render || !geometry) return
    const dpr = window.devicePixelRatio || 1
    const cssHeight = (render.heightPt / render.widthPt) * width
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(cssHeight * dpr))
    paintOps(canvas, toDisplayOps(layoutPage(overlay, geometry, position), geometry), {
      scale: pxPerPt,
      dpr,
      image: bitmap,
    })
  }, [render, geometry, overlay, position, width, pxPerPt, bitmap])

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-lg border border-neutral-200 bg-white"
    >
      {render ? (
        <img
          src={render.url}
          alt={`第 ${page} 页预览`}
          className="block w-full select-none"
          draggable={false}
        />
      ) : (
        <div className="flex aspect-[3/4] items-center justify-center text-sm text-neutral-400">
          {failedPage === page ? '无法预览这一页' : '正在渲染…'}
        </div>
      )}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {render && geometry && children ? children({ geometry, pxPerPt }) : null}
    </div>
  )
}