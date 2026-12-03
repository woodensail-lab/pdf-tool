import type { DisplayOp } from '@/engines/ops/layout'

const FONT_STACK = "system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif"

type PaintOptions = {
  /** CSS 像素每 pt；画布按 devicePixelRatio 放大，避免糊。 */
  scale: number
  dpr?: number
  /** 图片元素的位图；同一份布局里所有图片元素共用一张。 */
  image?: CanvasImageSource | null
}

/**
 * 把显示空间指令画到画布上。指令来自 `layoutPage` + `toDisplayOps`，
 * 与 Worker 里画的是同一串（见 layout.test.ts）。
 */
export function paintOps(
  canvas: HTMLCanvasElement,
  ops: DisplayOp[],
  options: PaintOptions,
): void {
  const context = canvas.getContext('2d')
  if (!context) return
  const dpr = options.dpr ?? 1
  const scale = options.scale * dpr

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.textBaseline = 'alphabetic'
  context.textAlign = 'left'

  for (const op of ops) {
    context.save()
    context.globalAlpha = op.opacity
    context.translate(op.centerXPt, op.centerYPt)
    // 显示空间 y 向下，正角度用 canvas 的负旋转表达。
    context.rotate((-op.angle * Math.PI) / 180)

    if (op.kind === 'text') {
      context.font = `${op.font === 'helvetica-bold' ? 600 : 400} ${op.sizePt}px ${FONT_STACK}`
      context.fillStyle = op.color
      context.fillText(
        op.text,
        -op.widthPt / 2,
        op.heightPt / 2 - 0.25 * op.sizePt,
      )
    } else if (options.image) {
      context.drawImage(
        options.image,
        -op.widthPt / 2,
        -op.heightPt / 2,
        op.widthPt,
        op.heightPt,
      )
    }

    context.restore()
  }
}