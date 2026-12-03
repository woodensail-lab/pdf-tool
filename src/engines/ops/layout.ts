import {
  FIRST_CODE,
  helveticaBoldWidths,
  helveticaWidths,
} from '@/engines/fonts/helvetica-widths'
import { PdfToolError } from '@/lib/errors'

/** 只能用标准字体的两条路径：拉丁水印与页码。中文一律走图片。 */
export type FontId = 'helvetica' | 'helvetica-bold'

export type Rotation = 0 | 90 | 180 | 270

/** 页面的用户空间尺寸与 /Rotate；pdf-lib 的 getSize() 返回的是未旋转的 MediaBox。 */
export type PageGeometry = { widthPt: number; heightPt: number; rotate: Rotation }

/** 显示空间：原点左上、y 向下，与用户在预览里看到的一致。 */
export type Point = { x: number; y: number }

/**
 * 位置按「对齐方式 + 距该边的偏移」存，而不是页面百分比：
 * 混合尺寸文档里，页码离页边的物理距离与字号都不会被缩放。
 */
export type Placement = {
  h: 'left' | 'center' | 'right'
  v: 'top' | 'center' | 'bottom'
  dxPt: number
  dyPt: number
  /** 显示空间角度，逆时针为正。 */
  angle: number
}

/** 平铺参数：offset 是图案相位，gap 是单元之间的空隙。 */
export type TileOptions = {
  offsetXPt: number
  offsetYPt: number
  gapXPt: number
  gapYPt: number
  angle: number
}

export type TextOptions = {
  kind: 'text'
  text: string
  font: FontId
  sizePt: number
  /** #rrggbb */
  color: string
  opacity: number
}

export type PageNumberOptions = {
  kind: 'page-number'
  format: 'n' | 'n-of-total'
  startAt: number
  font: FontId
  sizePt: number
  color: string
  opacity: number
}

export type ImageOptions = {
  kind: 'image'
  widthPt: number
  heightPt: number
  opacity: number
}

export type Renderable = TextOptions | PageNumberOptions | ImageOptions

/**
 * 一份布局模型。三个工具各产出一份：水印是 tiled，页码与签名是 single。
 * 只支持一个元素（D19），扩展新元素类型只需加 Renderable 分支。
 */
export type Overlay =
  | { kind: 'single'; render: Renderable; placement: Placement }
  | { kind: 'tiled'; render: Renderable; tile: TileOptions }

/** 该页在页范围中的序号（0 基）与页范围长度，用于页码的编号。 */
export type RangePosition = { index: number; count: number }

type OpBase = {
  centerXPt: number
  centerYPt: number
  widthPt: number
  heightPt: number
  /** 用户空间角度，逆时针为正。 */
  angle: number
}

export type TextOp = OpBase & {
  kind: 'text'
  text: string
  font: FontId
  sizePt: number
  color: string
  opacity: number
}

export type ImageOp = OpBase & { kind: 'image'; opacity: number }

/** 绘制指令，坐标为用户空间（PDF 原生：原点左下、y 向上、未旋转）。 */
export type DrawOp = TextOp | ImageOp

/** 显示空间的绘制指令，供预览画布直接画。 */
export type DisplayOp = DrawOp

/** WinAnsi 之外的字符（中文等）按 .notdef 的宽度算；中文本来就走图片路径。 */
const FALLBACK_WIDTH: Record<FontId, number> = { helvetica: 556, 'helvetica-bold': 611 }
const MAX_TILED_OPS = 4000

export function wrapAngle(angle: number): number {
  const wrapped = angle % 360
  if (wrapped > 180) return wrapped - 360
  if (wrapped <= -180) return wrapped + 360
  return wrapped
}

export function rotatePoint(dx: number, dy: number, angleDeg: number): Point {
  const radians = (angleDeg * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos }
}

/** 显示尺寸：90/270 时宽高互换。 */
export function displaySize(page: PageGeometry): { width: number; height: number } {
  return page.rotate % 180 === 0
    ? { width: page.widthPt, height: page.heightPt }
    : { width: page.heightPt, height: page.widthPt }
}

/** 用户空间 → 显示空间。 */
export function userToDisplay(point: Point, page: PageGeometry): Point {
  switch (page.rotate) {
    case 0:
      return { x: point.x, y: page.heightPt - point.y }
    case 90:
      return { x: point.y, y: point.x }
    case 180:
      return { x: page.widthPt - point.x, y: point.y }
    case 270:
      return { x: page.heightPt - point.y, y: page.widthPt - point.x }
  }
}

/** 显示空间 → 用户空间。270° 分支不是上面那支的对称式，必须单独写。 */
export function displayToUser(point: Point, page: PageGeometry): Point {
  switch (page.rotate) {
    case 0:
      return { x: point.x, y: page.heightPt - point.y }
    case 90:
      return { x: point.y, y: point.x }
    case 180:
      return { x: page.widthPt - point.x, y: point.y }
    case 270:
      return { x: page.widthPt - point.y, y: page.heightPt - point.x }
  }
}

/**
 * 文本的视觉宽度。注意不能用 pdf-lib 的 widthOfTextAtSize(text) 来核对：
 * 那个方法把 AFM 的 kerning 也算进去了，而 drawText 走的是单个 Tj，
 * 实际渲染宽度就是逐字 advance 之和（无字距调整）。这里按后者算。
 */
export function textWidthPt(text: string, sizePt: number, font: FontId): number {
  const table = font === 'helvetica-bold' ? helveticaBoldWidths : helveticaWidths
  let units = 0
  for (const char of text) {
    const index = (char.codePointAt(0) ?? 0) - FIRST_CODE
    units += (index >= 0 ? table[index] : undefined) ?? FALLBACK_WIDTH[font]
  }
  return (units / 1000) * sizePt
}

/** 页码的编号语义：起始页码是编号序列的起点，总数是序列的最后一号。 */
export function pageNumberLabel(render: PageNumberOptions, position: RangePosition): string {
  const value = render.startAt + position.index
  if (render.format === 'n') return String(value)
  return `${value} / ${render.startAt + position.count - 1}`
}

function labelOf(render: Renderable, position: RangePosition): string {
  if (render.kind === 'text') return render.text
  if (render.kind === 'page-number') return pageNumberLabel(render, position)
  return ''
}

/** 元素在未旋转时的内容框尺寸（显示空间与用户空间的尺寸互换由调用方处理）。 */
export function contentSize(
  render: Renderable,
  position: RangePosition,
): { widthPt: number; heightPt: number } {
  if (render.kind === 'image') return { widthPt: render.widthPt, heightPt: render.heightPt }
  return {
    widthPt: textWidthPt(labelOf(render, position), render.sizePt, render.font),
    heightPt: render.sizePt,
  }
}

/** 对齐方式 + 偏移 → 显示空间的元素中心点。 */
export function displayCenter(
  placement: Placement,
  page: PageGeometry,
  size: { widthPt: number; heightPt: number },
): Point {
  const display = displaySize(page)
  const left =
    placement.h === 'left'
      ? placement.dxPt
      : placement.h === 'center'
        ? (display.width - size.widthPt) / 2 + placement.dxPt
        : display.width - size.widthPt - placement.dxPt
  const top =
    placement.v === 'top'
      ? placement.dyPt
      : placement.v === 'center'
        ? (display.height - size.heightPt) / 2 + placement.dyPt
        : display.height - size.heightPt - placement.dyPt
  return { x: left + size.widthPt / 2, y: top + size.heightPt / 2 }
}

/** 拖动（显示空间位移）改的是偏移量；右边与底边的偏移方向相反。 */
export function nudgePlacement(
  placement: Placement,
  deltaXPt: number,
  deltaYPt: number,
): Placement {
  return {
    ...placement,
    dxPt: placement.h === 'right' ? placement.dxPt - deltaXPt : placement.dxPt + deltaXPt,
    dyPt: placement.v === 'bottom' ? placement.dyPt - deltaYPt : placement.dyPt + deltaYPt,
  }
}

/**
 * 改尺寸时保持元素中心不动，重新解出偏移量。
 * 不做这一步的话，右/底对齐的元素会以右上角为基点长，看起来像在往左上「游」。
 */
export function keepCenter(
  placement: Placement,
  page: PageGeometry,
  oldSize: { widthPt: number; heightPt: number },
  newSize: { widthPt: number; heightPt: number },
): Placement {
  const display = displaySize(page)
  const center = displayCenter(placement, page, oldSize)
  const dxPt =
    placement.h === 'left'
      ? center.x - newSize.widthPt / 2
      : placement.h === 'center'
        ? center.x - display.width / 2
        : display.width - center.x - newSize.widthPt / 2
  const dyPt =
    placement.v === 'top'
      ? center.y - newSize.heightPt / 2
      : placement.v === 'center'
        ? center.y - display.height / 2
        : display.height - center.y - newSize.heightPt / 2
  return { ...placement, dxPt, dyPt }
}

/** 让元素中心留在页内；允许贴边，不允许整块跑到页外。 */
export function clampPlacement(
  placement: Placement,
  page: PageGeometry,
  size: { widthPt: number; heightPt: number },
): Placement {
  const display = displaySize(page)
  const center = displayCenter(placement, page, size)
  const clampedX = Math.min(Math.max(center.x, 0), display.width)
  const clampedY = Math.min(Math.max(center.y, 0), display.height)
  return nudgePlacement(placement, clampedX - center.x, clampedY - center.y)
}

function toUserOp(
  render: Renderable,
  page: PageGeometry,
  displayCenterPoint: Point,
  size: { widthPt: number; heightPt: number },
  displayAngle: number,
  position: RangePosition,
): DrawOp {
  const center = displayToUser(displayCenterPoint, page)
  const swap = page.rotate % 180 !== 0
  const angle = wrapAngle(displayAngle + page.rotate)
  const widthPt = swap ? size.heightPt : size.widthPt
  const heightPt = swap ? size.widthPt : size.heightPt

  if (render.kind === 'image') {
    return {
      kind: 'image',
      opacity: render.opacity,
      centerXPt: center.x,
      centerYPt: center.y,
      widthPt,
      heightPt,
      angle,
    }
  }

  return {
    kind: 'text',
    text: labelOf(render, position),
    font: render.font,
    sizePt: render.sizePt,
    color: render.color,
    opacity: render.opacity,
    centerXPt: center.x,
    centerYPt: center.y,
    widthPt,
    heightPt,
    angle,
  }
}

/** 布局模型 + 页面几何 → 该页的绘制指令。纯函数，两侧共用。 */
export function layoutPage(
  overlay: Overlay,
  page: PageGeometry,
  position: RangePosition,
): DrawOp[] {
  const size = contentSize(overlay.render, position)

  if (overlay.kind === 'single') {
    const center = displayCenter(overlay.placement, page, size)
    return [toUserOp(overlay.render, page, center, size, overlay.placement.angle, position)]
  }

  const tile = overlay.tile
  const stepX = size.widthPt + tile.gapXPt
  const stepY = size.heightPt + tile.gapYPt
  if (stepX <= 1 || stepY <= 1) {
    throw new PdfToolError('BAD_RANGE', '水印间距太小，请调大间距或减小字号。')
  }

  const display = displaySize(page)
  const startX = Math.ceil((0 - size.widthPt - tile.offsetXPt) / stepX)
  const endX = Math.floor((display.width - tile.offsetXPt) / stepX)
  const startY = Math.ceil((0 - size.heightPt - tile.offsetYPt) / stepY)
  const endY = Math.floor((display.height - tile.offsetYPt) / stepY)
  const cells = (endX - startX + 1) * (endY - startY + 1)
  if (cells > MAX_TILED_OPS) {
    throw new PdfToolError('BAD_RANGE', '水印太密了，请调大间距或减小字号。')
  }

  const ops: DrawOp[] = []
  for (let row = startY; row <= endY; row += 1) {
    for (let column = startX; column <= endX; column += 1) {
      const left = tile.offsetXPt + column * stepX
      const top = tile.offsetYPt + row * stepY
      const center = { x: left + size.widthPt / 2, y: top + size.heightPt / 2 }
      ops.push(toUserOp(overlay.render, page, center, size, tile.angle, position))
    }
  }
  return ops
}

/** 用户空间指令 → 显示空间指令，供预览画布直接绘制。 */
export function toDisplayOps(ops: DrawOp[], page: PageGeometry): DisplayOp[] {
  const swap = page.rotate % 180 !== 0
  return ops.map((op) => {
    const center = userToDisplay({ x: op.centerXPt, y: op.centerYPt }, page)
    return {
      ...op,
      centerXPt: center.x,
      centerYPt: center.y,
      widthPt: swap ? op.heightPt : op.widthPt,
      heightPt: swap ? op.widthPt : op.heightPt,
      angle: wrapAngle(op.angle - page.rotate),
    }
  })
}

export type DisplayBox = {
  centerXPt: number
  centerYPt: number
  widthPt: number
  heightPt: number
  angle: number
}

/** 单元素在显示空间的包围盒，供拖拽层摆放手柄；平铺返回 null（拖动 = 平移相位）。 */
export function elementDisplayBox(
  overlay: Overlay,
  page: PageGeometry,
  position: RangePosition,
): DisplayBox | null {
  if (overlay.kind !== 'single') return null
  const size = contentSize(overlay.render, position)
  const center = displayCenter(overlay.placement, page, size)
  return {
    centerXPt: center.x,
    centerYPt: center.y,
    widthPt: size.widthPt,
    heightPt: size.heightPt,
    angle: overlay.placement.angle,
  }
}

/** pdf-lib 需要的锚点：文本是基线左端，图片是未旋转包围盒左下角。 */
export function opAnchor(op: DrawOp): Point {
  const baselineOffset = op.kind === 'text' ? 0.25 * op.sizePt : 0
  const rotated = rotatePoint(-op.widthPt / 2, -op.heightPt / 2 + baselineOffset, op.angle)
  return { x: op.centerXPt + rotated.x, y: op.centerYPt + rotated.y }
}