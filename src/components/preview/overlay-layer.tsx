import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { DisplayBox, PageGeometry } from '@/engines/ops/layout'
import { displaySize, rotatePoint } from '@/engines/ops/layout'
import {
  angleFromOffset,
  clampCenter,
  distanceOf,
  rotateByDrag,
  scaleByDrag,
} from '@/components/preview/geometry'

type Gesture =
  | {
      kind: 'drag'
      startX: number
      startY: number
      startCenterX: number
      startCenterY: number
      emittedX: number
      emittedY: number
    }
  | { kind: 'resize'; startWidthPt: number; startDistance: number }
  | { kind: 'rotate'; startAngle: number; startPointerAngle: number }

type OverlayLayerProps = {
  geometry: PageGeometry
  pxPerPt: number
  /** 单元素的显示空间包围盒；平铺传 null（整页都是拖动面）。 */
  box: DisplayBox | null
  onDrag: (deltaXPt: number, deltaYPt: number) => void
  onResize?: ((widthPt: number, geometry: PageGeometry) => void) | undefined
  onRotate?: ((angle: number) => void) | undefined
}

/**
 * 交互层：拖动、拖角等比缩放、旋转手柄、方向键微调。
 * 只产生「显示空间的位移 / 缩放倍数 / 绝对角度」，位置语义由工具自己解释。
 */
export function OverlayLayer({
  geometry,
  pxPerPt,
  box,
  onDrag,
  onResize,
  onRotate,
}: OverlayLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [editing, setEditing] = useState(false)
  const displaySizePt = displaySize(geometry)
  const page = { widthPt: displaySizePt.width, heightPt: displaySizePt.height }

  function localPoint(event: ReactPointerEvent): { x: number; y: number } {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function pointToPt(point: { x: number; y: number }) {
    return { x: point.x / pxPerPt, y: point.y / pxPerPt }
  }

  function beginDrag(event: ReactPointerEvent) {
    if (!box) return
    const point = pointToPt(localPoint(event))
    // 命中要按元素自己的坐标系算，否则转过 90° 之后可点区域还是原来横着的形状。
    const local = rotatePoint(point.x - box.centerXPt, point.y - box.centerYPt, box.angle)
    const padX = Math.max(box.widthPt / 2, 22 / pxPerPt)
    const padY = Math.max(box.heightPt / 2, 22 / pxPerPt)
    if (Math.abs(local.x) > padX || Math.abs(local.y) > padY) return
    startDrag(event)
  }

  function startDrag(event: ReactPointerEvent) {
    containerRef.current?.setPointerCapture(event.pointerId)
    gesture.current = {
      kind: 'drag',
      startX: event.clientX,
      startY: event.clientY,
      startCenterX: box?.centerXPt ?? 0,
      startCenterY: box?.centerYPt ?? 0,
      emittedX: 0,
      emittedY: 0,
    }
    setEditing(true)
  }

  function handlePointerDown(event: ReactPointerEvent) {
    if (!box) {
      startDrag(event)
      return
    }
    beginDrag(event)
  }

  function handleMove(event: ReactPointerEvent) {
    const current = gesture.current
    if (!current) return

    if (current.kind === 'drag') {
      const rawX = (event.clientX - current.startX) / pxPerPt
      const rawY = (event.clientY - current.startY) / pxPerPt
      let targetX = rawX
      let targetY = rawY

      // 位置一律以「按下时的中心 + 累计位移」推算，不读会落后一帧的 box。
      if (box) {
        const center = clampCenter(
          { x: current.startCenterX + targetX, y: current.startCenterY + targetY },
          page,
        )
        targetX = center.x - current.startCenterX
        targetY = center.y - current.startCenterY
      }

      onDrag(targetX - current.emittedX, targetY - current.emittedY)
      current.emittedX = targetX
      current.emittedY = targetY
      return
    }

    if (current.kind === 'resize' && box && onResize) {
      const point = pointToPt(localPoint(event))
      const offset = { x: point.x - box.centerXPt, y: point.y - box.centerYPt }
      // 直接给目标宽度：同一帧里来了多个事件也只会收敛到同一个值，不会累乘。
      onResize(
        scaleByDrag(current.startWidthPt, current.startDistance, distanceOf(offset)),
        geometry,
      )
      return
    }

    if (current.kind === 'rotate' && box && onRotate) {
      const point = pointToPt(localPoint(event))
      const pointerAngle = angleFromOffset({
        x: point.x - box.centerXPt,
        y: point.y - box.centerYPt,
      })
      const angle = rotateByDrag(current.startAngle, current.startPointerAngle, pointerAngle)
      onRotate(angle)
    }
  }

  function endGesture() {
    gesture.current = null
    setEditing(false)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    const step = event.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    onDrag(move[0], move[1])
  }

  const boxStyle = box
    ? {
        left: `${box.centerXPt * pxPerPt}px`,
        top: `${box.centerYPt * pxPerPt}px`,
        width: `${box.widthPt * pxPerPt}px`,
        height: `${box.heightPt * pxPerPt}px`,
        transform: `translate(-50%, -50%) rotate(${-box.angle}deg)`,
      }
    : undefined

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handleMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="group"
      aria-label="在预览上拖动调整位置，方向键微调"
    >
      {box && (
        <div style={boxStyle} className="absolute outline-none">
          <div className="pointer-events-none absolute inset-0 border border-dashed border-blue-500/70" />
          {onResize && (
            <button
              type="button"
              aria-label="拖动缩放"
              onPointerDown={(event) => {
                event.stopPropagation()
                containerRef.current?.setPointerCapture(event.pointerId)
                const startPoint = pointToPt(localPoint(event))
                gesture.current = {
                  kind: 'resize',
                  startWidthPt: box.widthPt,
                  startDistance: distanceOf({
                    x: startPoint.x - box.centerXPt,
                    y: startPoint.y - box.centerYPt,
                  }),
                }
                setEditing(true)
              }}
              className="absolute -bottom-4 -right-4 flex size-11 cursor-nwse-resize items-center justify-center"
            >
              <span className="size-3 rounded-full border-2 border-white bg-blue-600 shadow" />
            </button>
          )}
          {onRotate && (
            <button
              type="button"
              aria-label="拖动旋转"
              onPointerDown={(event) => {
                event.stopPropagation()
                containerRef.current?.setPointerCapture(event.pointerId)
                const startPoint = pointToPt(localPoint(event))
                gesture.current = {
                  kind: 'rotate',
                  startAngle: box.angle,
                  startPointerAngle: angleFromOffset({
                    x: startPoint.x - box.centerXPt,
                    y: startPoint.y - box.centerYPt,
                  }),
                }
                setEditing(true)
              }}
              className="absolute -top-4 left-1/2 flex size-11 -translate-x-1/2 -translate-y-full cursor-grab items-center justify-center"
            >
              <span className="size-3 rounded-full border-2 border-white bg-blue-600 shadow" />
            </button>
          )}
          {editing && (
            <span className="absolute -top-10 left-1/2 -translate-x-1/2 rounded bg-neutral-900/80 px-2 py-0.5 text-[11px] tabular-nums text-white">
              {Math.round(box.widthPt)}×{Math.round(box.heightPt)}pt · {Math.round(box.angle)}°
            </span>
          )}
        </div>
      )}
    </div>
  )
}