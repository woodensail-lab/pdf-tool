import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import {
  clampPlacement,
  displayCenter,
  displaySize,
  elementDisplayBox,
  displayToUser,
  keepCenter,
  layoutPage,
  nudgePlacement,
  opAnchor,
  pageNumberLabel,
  textWidthPt,
  toDisplayOps,
  userToDisplay,
  wrapAngle,
  type Overlay,
  type PageGeometry,
  type Placement,
  type TextOptions,
} from '@/engines/ops/layout'

const A4: PageGeometry = { widthPt: 595.28, heightPt: 841.89, rotate: 0 }
const A4_ROT90: PageGeometry = { widthPt: 595.28, heightPt: 841.89, rotate: 90 }
const A4_ROT180: PageGeometry = { widthPt: 595.28, heightPt: 841.89, rotate: 180 }
const A4_ROT270: PageGeometry = { widthPt: 595.28, heightPt: 841.89, rotate: 270 }

const TEXT: TextOptions = {
  kind: 'text',
  text: '机密',
  font: 'helvetica-bold',
  sizePt: 36,
  color: '#111111',
  opacity: 0.18,
}

const SINGLE: Placement = { h: 'center', v: 'center', dxPt: 0, dyPt: 0, angle: 0 }

describe('坐标换算', () => {
  it('四个旋转分支正反两次都回到原点', () => {
    for (const page of [A4, A4_ROT90, A4_ROT180, A4_ROT270]) {
      const point = { x: 123.4, y: 56.7 }
      const viaDisplay = displayToUser(userToDisplay(point, page), page)
      expect(viaDisplay.x).toBeCloseTo(point.x, 6)
      expect(viaDisplay.y).toBeCloseTo(point.y, 6)
      const viaUser = userToDisplay(displayToUser(point, page), page)
      expect(viaUser.x).toBeCloseTo(point.x, 6)
      expect(viaUser.y).toBeCloseTo(point.y, 6)
    }
  })

  it('旋转 90 时显示尺寸宽高互换', () => {
    expect(displaySize(A4)).toEqual({ width: 595.28, height: 841.89 })
    expect(displaySize(A4_ROT90)).toEqual({ width: 841.89, height: 595.28 })
    expect(displaySize(A4_ROT180)).toEqual({ width: 595.28, height: 841.89 })
    expect(displaySize(A4_ROT270)).toEqual({ width: 841.89, height: 595.28 })
  })

  it('旋转 90 时页面左上角落在用户空间的原点上方', () => {
    // 显示空间左上角 (0,0) 对应用户空间的 (0,0)
    expect(displayToUser({ x: 0, y: 0 }, A4_ROT90)).toEqual({ x: 0, y: 0 })
    // 显示空间右上角 (H, 0) 对应用户空间的 (0, H)
    expect(displayToUser({ x: 841.89, y: 0 }, A4_ROT90)).toEqual({ x: 0, y: 841.89 })
  })

  it('角度归一化到 (-180, 180]', () => {
    expect(wrapAngle(0)).toBe(0)
    expect(wrapAngle(360)).toBe(0)
    expect(wrapAngle(450)).toBe(90)
    expect(wrapAngle(-270)).toBe(90)
    expect(wrapAngle(180)).toBe(180)
    expect(wrapAngle(-180)).toBe(180)
  })
})

describe('文本度量', () => {
  it('与 pdf-lib 的逐字 advance 之和一致', async () => {
    const doc = await PDFDocument.create()
    const regular = await doc.embedFont(StandardFonts.Helvetica)
    const bold = await doc.embedFont(StandardFonts.HelveticaBold)
    const samples = ['CONFIDENTIAL', '1 / 10', 'Hello, World! 123', 'é', '机密']

    const sum = (font: typeof regular, text: string) => {
      let total = 0
      for (const char of text) total += font.widthOfTextAtSize(char, 36)
      return total
    }

    for (const sample of samples) {
      // 特意不用 widthOfTextAtSize(整串)：它把 AFM 的 kerning 算了进去，
      // 而 drawText 走单个 Tj、实际渲染不带字距调整。这里对齐的是渲染结果。
      expect(textWidthPt(sample, 36, 'helvetica')).toBeCloseTo(sum(regular, sample), 6)
      expect(textWidthPt(sample, 36, 'helvetica-bold')).toBeCloseTo(sum(bold, sample), 6)
    }
  })

  it('字号翻倍宽度翻倍', () => {
    expect(textWidthPt('DRAFT', 72, 'helvetica')).toBeCloseTo(
      textWidthPt('DRAFT', 36, 'helvetica') * 2,
      6,
    )
  })
})

describe('页码标签', () => {
  const base = { kind: 'page-number' as const, startAt: 1, font: 'helvetica' as const, sizePt: 10, color: '#111111', opacity: 0.75 }

  it('只写页码时按序列递增', () => {
    expect(pageNumberLabel({ ...base, format: 'n' }, { index: 0, count: 6 })).toBe('1')
    expect(pageNumberLabel({ ...base, format: 'n' }, { index: 5, count: 6 })).toBe('6')
  })

  it('总数是序列最后一号，而不是文档总页数', () => {
    expect(pageNumberLabel({ ...base, format: 'n-of-total' }, { index: 0, count: 6 })).toBe('1 / 6')
    expect(pageNumberLabel({ ...base, format: 'n-of-total' }, { index: 5, count: 6 })).toBe('6 / 6')
  })

  it('起始页不为 1 时总数跟着起点走', () => {
    const from3 = { ...base, startAt: 3, format: 'n-of-total' as const }
    expect(pageNumberLabel(from3, { index: 0, count: 6 })).toBe('3 / 8')
    expect(pageNumberLabel(from3, { index: 5, count: 6 })).toBe('8 / 8')
  })
})

describe('单元素布局', () => {
  it('居中的元素落在页面中心', () => {
    const overlay: Overlay = { kind: 'single', render: TEXT, placement: SINGLE }
    const [op] = layoutPage(overlay, A4, { index: 0, count: 1 })
    expect(op?.centerXPt).toBeCloseTo(595.28 / 2, 4)
    expect(op?.centerYPt).toBeCloseTo(841.89 / 2, 4)
  })

  it('逐页一致：两份不同尺寸页面上的页脚距底距离相同', () => {
    const placement: Placement = { h: 'center', v: 'bottom', dxPt: 0, dyPt: 16, angle: 0 }
    const overlay: Overlay = { kind: 'single', render: TEXT, placement }
    const small: PageGeometry = { widthPt: 420, heightPt: 595, rotate: 0 }
    const large: PageGeometry = { widthPt: 842, heightPt: 1191, rotate: 0 }

    const a = layoutPage(overlay, small, { index: 0, count: 2 })[0]
    const b = layoutPage(overlay, large, { index: 1, count: 2 })[0]
    expect(a && b).toBeTruthy()
    if (!a || !b) return
    expect(a.centerYPt).toBeCloseTo(16 + a.heightPt / 2, 6)
    expect(b.centerYPt).toBeCloseTo(16 + b.heightPt / 2, 6)
    // 水平都居中，但物理位置不同
    expect(a.centerXPt).toBeCloseTo(210, 6)
    expect(b.centerXPt).toBeCloseTo(421, 6)
  })

  it('旋转 90 的页面：指令中心反算回显示空间与原位一致', () => {
    const placement: Placement = { h: 'center', v: 'bottom', dxPt: 0, dyPt: 16, angle: 0 }
    const overlay: Overlay = { kind: 'single', render: TEXT, placement }
    const size = { widthPt: textWidthPt('机密', 36, 'helvetica-bold'), heightPt: 36 }
    const expected = displayCenter(placement, A4_ROT90, size)
    const [op] = layoutPage(overlay, A4_ROT90, { index: 0, count: 1 })
    expect(op).toBeTruthy()
    if (!op) return
    const back = userToDisplay({ x: op.centerXPt, y: op.centerYPt }, A4_ROT90)
    expect(back.x).toBeCloseTo(expected.x, 6)
    expect(back.y).toBeCloseTo(expected.y, 6)
  })

  it('旋转页上的文字角度随页面一起转，回到显示空间仍是设定角度', () => {
    const overlay: Overlay = {
      kind: 'single',
      render: TEXT,
      placement: { ...SINGLE, angle: 45 },
    }
    const [op] = layoutPage(overlay, A4_ROT90, { index: 0, count: 1 })
    expect(op?.angle).toBe(135)
    expect(toDisplayOps(op ? [op] : [], A4_ROT90)[0]?.angle).toBe(45)
  })

  it('文本锚点到中心的距离等于基线左端的偏心距', () => {
    const overlay: Overlay = {
      kind: 'single',
      render: TEXT,
      placement: { ...SINGLE, angle: 90 },
    }
    const [op] = layoutPage(overlay, A4, { index: 0, count: 1 })
    expect(op).toBeTruthy()
    if (!op) return
    const anchor = opAnchor(op)
    const distance = Math.hypot(anchor.x - op.centerXPt, anchor.y - op.centerYPt)
    const expected = Math.hypot(op.widthPt / 2, -op.heightPt / 2 + 0.25 * op.heightPt)
    expect(distance).toBeCloseTo(expected, 6)
  })

  it('显示包围盒与布局指令一致', () => {
    const overlay: Overlay = { kind: 'single', render: TEXT, placement: SINGLE }
    const box = elementDisplayBox(overlay, A4, { index: 0, count: 1 })
    expect(box).toBeTruthy()
    expect(box?.centerXPt).toBeCloseTo(595.28 / 2, 6)
    expect(box?.centerYPt).toBeCloseTo(841.89 / 2, 6)
  })
})

describe('平铺布局', () => {
  const overlay: Overlay = {
    kind: 'tiled',
    render: { ...TEXT, text: 'DRAFT' },
    tile: { offsetXPt: 0, offsetYPt: 0, gapXPt: 40, gapYPt: 80, angle: 45 },
  }

  it('铺满整页且没有越界太远的单元', () => {
    const ops = layoutPage(overlay, A4, { index: 0, count: 1 })
    expect(ops.length).toBeGreaterThan(3)
    const display = displaySize(A4)
    for (const op of ops) {
      const center = userToDisplay({ x: op.centerXPt, y: op.centerYPt }, A4)
      expect(center.x).toBeGreaterThanOrEqual(-op.widthPt)
      expect(center.x).toBeLessThanOrEqual(display.width + op.widthPt)
      expect(center.y).toBeGreaterThanOrEqual(-op.heightPt)
      expect(center.y).toBeLessThanOrEqual(display.height + op.heightPt)
    }
  })

  it('相位平移后单元位置整体平移', () => {
    const shifted: Overlay = {
      kind: 'tiled',
      render: { ...TEXT, text: 'DRAFT' },
      tile: { offsetXPt: 10, offsetYPt: 20, gapXPt: 40, gapYPt: 80, angle: 0 },
    }
    const base = layoutPage({ ...overlay, tile: { ...overlay.tile, angle: 0 } }, A4, {
      index: 0,
      count: 1,
    })
    const moved = layoutPage(shifted, A4, { index: 0, count: 1 })
    expect(moved.length).toBe(base.length)
    const first = moved[0]
    const baseFirst = base[0]
    expect(first && baseFirst).toBeTruthy()
    if (!first || !baseFirst) return
    expect(first.centerXPt - baseFirst.centerXPt).toBeCloseTo(10, 6)
    expect(first.centerYPt - baseFirst.centerYPt).toBeCloseTo(-20, 6)
  })

  it('间距过小直接报错而不是画一万个单元', () => {
    const dense: Overlay = {
      kind: 'tiled',
      render: { ...TEXT, sizePt: 36 },
      tile: { offsetXPt: 0, offsetYPt: 0, gapXPt: -35.9, gapYPt: -35.9, angle: 0 },
    }
    expect(() => layoutPage(dense, A4, { index: 0, count: 1 })).toThrow()
  })

  it('平铺没有单元素包围盒', () => {
    expect(elementDisplayBox(overlay, A4, { index: 0, count: 1 })).toBeNull()
  })
})

describe('拖动与夹取', () => {
  it('右边/底边对齐时偏移方向相反', () => {
    const right: Placement = { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 0 }
    const moved = nudgePlacement(right, 10, 10)
    expect(moved.dxPt).toBe(30)
    expect(moved.dyPt).toBe(30)
  })

  it('居中对齐时偏移同向累加', () => {
    const centered: Placement = { h: 'center', v: 'center', dxPt: 0, dyPt: 0, angle: 0 }
    expect(nudgePlacement(centered, 10, -5)).toMatchObject({ dxPt: 10, dyPt: -5 })
  })

  it('夹取后元素中心留在页内', () => {
    const placement: Placement = { h: 'center', v: 'center', dxPt: 1000, dyPt: -1000, angle: 0 }
    const size = { widthPt: 100, heightPt: 20 }
    const clamped = clampPlacement(placement, A4, size)
    const center = displayCenter(clamped, A4, size)
    expect(center.x).toBeLessThanOrEqual(595.28 + 1e-6)
    expect(center.y).toBeGreaterThanOrEqual(0)
    expect(center.x).toBeGreaterThan(0)
    expect(center.y).toBeLessThan(841.89)
  })
})
describe('预览与导出在旋转页上一致', () => {
  const overlay: Overlay = {
    kind: 'tiled',
    render: { ...TEXT, text: 'DRAFT' },
    tile: { offsetXPt: 0, offsetYPt: 0, gapXPt: 40, gapYPt: 100, angle: 45 },
  }
  const position = { index: 0, count: 1 }

  it('显示空间几何（预览）与用户空间几何（导出）产出同位置的指令', () => {
    // 导出侧：pdf-lib 的 MediaBox + /Rotate
    const exported = toDisplayOps(layoutPage(overlay, A4_ROT90, position), A4_ROT90)
    // 预览侧：pdf.js 返回的显示尺寸，坐标系本身就是显示空间
    const preview = { widthPt: 841.89, heightPt: 595.28, rotate: 0 as const }
    const fromPreview = toDisplayOps(layoutPage(overlay, preview, position), preview)

    expect(fromPreview.length).toBe(exported.length)
    exported.forEach((op, index) => {
      const other = fromPreview[index]
      expect(other?.centerXPt).toBeCloseTo(op.centerXPt, 6)
      expect(other?.centerYPt).toBeCloseTo(op.centerYPt, 6)
      expect(other?.angle).toBeCloseTo(op.angle, 6)
    })
  })

  it('预览把显示尺寸当成用户空间再带上 rotate 就会缩水（回归）', () => {
    const preview = { widthPt: 841.89, heightPt: 595.28, rotate: 0 as const }
    const correct = toDisplayOps(layoutPage(overlay, preview, position), preview)
    const wrongGeometry = { widthPt: 841.89, heightPt: 595.28, rotate: 90 as const }
    const broken = toDisplayOps(layoutPage(overlay, wrongGeometry, position), wrongGeometry)

    const maxX = (ops: typeof correct) => Math.max(...ops.map((op) => op.centerXPt))
    expect(maxX(correct)).toBeGreaterThan(preview.widthPt * 0.9)
    expect(maxX(broken)).toBeLessThan(preview.widthPt * 0.8)
  })
})


describe('缩放保持中心', () => {
  const oldSize = { widthPt: 120, heightPt: 40 }
  const newSize = { widthPt: 240, heightPt: 80 }
  const cases: Placement[] = [
    { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 0 },
    { h: 'center', v: 'center', dxPt: 0, dyPt: 0, angle: 0 },
    { h: 'left', v: 'top', dxPt: 30, dyPt: 30, angle: 0 },
    { h: 'center', v: 'top', dxPt: 10, dyPt: 20, angle: 0 },
  ]

  it('四种对齐方式下中心都不动', () => {
    for (const placement of cases) {
      const before = displayCenter(placement, A4, oldSize)
      const after = displayCenter(keepCenter(placement, A4, oldSize, newSize), A4, newSize)
      expect(after.x).toBeCloseTo(before.x, 6)
      expect(after.y).toBeCloseTo(before.y, 6)
    }
  })

  it('右底对齐时向两侧对称长，不再只往左上长', () => {
    const placement: Placement = { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 0 }
    const resized = keepCenter(placement, A4, oldSize, newSize)
    const before = displayCenter(placement, A4, oldSize)
    const after = displayCenter(resized, A4, newSize)
    const grown = (newSize.widthPt - oldSize.widthPt) / 2

    expect(after.x + newSize.widthPt / 2).toBeCloseTo(before.x + oldSize.widthPt / 2 + grown, 6)
    expect(after.x - newSize.widthPt / 2).toBeCloseTo(before.x - oldSize.widthPt / 2 - grown, 6)
  })
})
