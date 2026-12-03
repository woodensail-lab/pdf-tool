import { describe, expect, it } from 'vitest'
import {
  angleFromOffset,
  clampCenter,
  rotateByDrag,
  scaleByDrag,
  wrapDegrees,
} from '@/components/preview/geometry'

describe('夹取', () => {
  it('中心留在页内', () => {
    expect(clampCenter({ x: -10, y: 900 }, { widthPt: 600, heightPt: 800 })).toEqual({
      x: 0,
      y: 800,
    })
  })
})

describe('缩放与角度', () => {
  it('按指针距离比给出目标宽度', () => {
    expect(scaleByDrag(120, 100, 200)).toBe(240)
    expect(scaleByDrag(120, 100, 50)).toBe(60)
    expect(scaleByDrag(120, 100, 100)).toBe(120)
  })

  it('缩放的上下限', () => {
    expect(scaleByDrag(120, 100, 0)).toBeCloseTo(6, 6)
    expect(scaleByDrag(120, 100, 100000)).toBe(2400)
  })

  it('起点距离为 0 时保持原宽，不产生 NaN', () => {
    expect(scaleByDrag(120, 0, 50)).toBe(120)
  })

  it('从手柄正上方按下不会跳角度', () => {
    // 手柄在元素正上方：指针方向是 90°，元素当前是 0°。按下本身不该产生变化。
    expect(rotateByDrag(0, 90, 90)).toBe(0)
    // 往右拖一点（指针 45°）→ 元素转 -45°
    expect(rotateByDrag(0, 90, 45)).toBe(-45)
  })

  it('旋转按角度差累加，不重置到指针方向', () => {
    expect(rotateByDrag(30, 90, 120)).toBe(60)
    expect(rotateByDrag(30, 90, 0)).toBe(-60)
  })

  it('跨 ±180 时按最短方向算', () => {
    expect(rotateByDrag(10, 170, -170)).toBe(30)
    expect(wrapDegrees(190)).toBe(-170)
  })

  it('角度按显示空间逆时针计算', () => {
    expect(angleFromOffset({ x: 10, y: 0 })).toBe(0)
    expect(angleFromOffset({ x: 0, y: -10 })).toBe(90)
    expect(angleFromOffset({ x: -10, y: 0 })).toBe(180)
    expect(angleFromOffset({ x: 0, y: 10 })).toBe(-90)
  })
})