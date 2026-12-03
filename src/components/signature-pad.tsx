import { forwardRef, useCallback, useImperativeHandle, useRef, useState, type PointerEvent } from 'react'
import { canvasToPngBytes } from '@/lib/canvas'

export type SignaturePadHandle = {
  toPng: () => Promise<Uint8Array>
  clear: () => void
  hasInk: boolean
}

type SignaturePadProps = { disabled?: boolean; onInkChange?: ((hasInk: boolean) => void) | undefined }

/** 手写签名画布，输出透明背景的 PNG。 */
export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(
  function SignaturePad({ disabled = false, onInkChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const drawing = useRef(false)
    const inked = useRef(false)
    const [hasInk, setHasInk] = useState(false)

    function getContext(): CanvasRenderingContext2D | null {
      return canvasRef.current?.getContext('2d') ?? null
    }

    function pointOf(event: PointerEvent<HTMLCanvasElement>) {
      const canvas = canvasRef.current
      if (!canvas) return { x: 0, y: 0 }
      const rect = canvas.getBoundingClientRect()
      return {
        x: (event.clientX - rect.left) * (canvas.width / rect.width),
        y: (event.clientY - rect.top) * (canvas.height / rect.height),
      }
    }

    function start(event: PointerEvent<HTMLCanvasElement>) {
      if (disabled) return
      const canvas = canvasRef.current
      const context = getContext()
      if (!canvas || !context) return
      drawing.current = true
      canvas.setPointerCapture(event.pointerId)
      const { x, y } = pointOf(event)
      context.beginPath()
      context.moveTo(x, y)
      context.lineWidth = 4
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.strokeStyle = '#111827'
    }

    function move(event: PointerEvent<HTMLCanvasElement>) {
      if (!drawing.current) return
      const context = getContext()
      if (!context) return
      const { x, y } = pointOf(event)
      context.lineTo(x, y)
      context.stroke()
    }

    function end() {
      if (!drawing.current) return
      drawing.current = false
      inked.current = true
      setHasInk(true)
      onInkChange?.(true)
    }

    const clear = useCallback(() => {
      const canvas = canvasRef.current
      const context = getContext()
      if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
      inked.current = false
      setHasInk(false)
      onInkChange?.(false)
    }, [onInkChange])

    useImperativeHandle(
      ref,
      () => ({
        hasInk,
        clear,
        toPng: async () => {
          const canvas = canvasRef.current
          if (!canvas || !inked.current) throw new Error('请先手写签名')
          return await canvasToPngBytes(canvas)
        },
      }),
      [hasInk, clear],
    )

    return (
      <div className="space-y-2">
        <canvas
          ref={canvasRef}
          width={600}
          height={200}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          className="h-40 w-full max-w-md touch-none rounded-lg border border-dashed border-neutral-300 bg-white"
        />
        <div className="flex items-center gap-3 text-sm">
          <button
            type="button"
            className="text-neutral-500 hover:text-neutral-800"
            onClick={clear}
            disabled={disabled}
          >
            清空签名
          </button>
          <span className="text-xs text-neutral-400">用鼠标或手指在上方空白处签名</span>
        </div>
      </div>
    )
  },
)