export type Point = { x: number; y: number }
export type Size = { widthPt: number; heightPt: number }

/** 把元素中心夹在页内。 */
export function clampCenter(center: Point, page: Size): Point {
  return {
    x: Math.min(Math.max(center.x, 0), page.widthPt),
    y: Math.min(Math.max(center.y, 0), page.heightPt),
  }
}

/** 指针到元素中心的距离（pt）；缩放只看距离，所以与元素角度无关。 */
export function distanceOf(offset: Point): number {
  return Math.hypot(offset.x, offset.y)
}

/**
 * 拖角缩放：按「当前距离 / 按下时的距离」换算，直接返回目标宽度。
 * 返回绝对值而不是倍数——倍数会被连续事件累乘，来回抖。
 */
export function scaleByDrag(
  startWidthPt: number,
  startDistance: number,
  distance: number,
): number {
  if (startDistance <= 0) return startWidthPt
  const scale = Math.min(Math.max(distance / startDistance, 0.05), 20)
  return startWidthPt * scale
}

/** 角度归一化到 (-180, 180]。 */
export function wrapDegrees(angleDeg: number): number {
  const wrapped = angleDeg % 360
  if (wrapped > 180) return wrapped - 360
  if (wrapped <= -180) return wrapped + 360
  return wrapped
}

/**
 * 拖动旋转：按「指针相对手势起点的角度差」转，而不是把元素直接对到指针方向。
 * 否则一按下就会跳到指针所在方向（手柄在正上方 → 立刻 +90°）。
 */
export function rotateByDrag(
  startAngle: number,
  startPointerAngle: number,
  pointerAngle: number,
): number {
  return wrapDegrees(startAngle + wrapDegrees(pointerAngle - startPointerAngle))
}

/** 显示空间里「指针指向的方向」对应的逆时针角度（度）。 */
export function angleFromOffset(offset: Point): number {
  const raw = (Math.atan2(-offset.y, offset.x) * 180) / Math.PI
  const normalized = ((raw % 360) + 360) % 360
  return Math.round(normalized > 180 ? normalized - 360 : normalized)
}