// 一次性生成 Helvetica / HelveticaBold 的 WinAnsi 字宽表。
// 用法：node scripts/gen-font-widths.mjs > src/engines/fonts/helvetica-widths.ts
// 宽度取标准 14 字体内置的 AFM 数据（每 em ×1000），与 pdf-lib 的度量完全一致。
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib'

const FIRST = 0x20
const LAST = 0xff

function rows(values) {
  const lines = []
  for (let i = 0; i < values.length; i += 16) {
    lines.push(`  ${values.slice(i, i + 16).join(', ')},`)
  }
  return lines.join('\n')
}

const doc = await PDFDocument.create()
const tables = []

for (const [key, name] of [
  ['helveticaWidths', 'Helvetica'],
  ['helveticaBoldWidths', 'HelveticaBold'],
]) {
  const font = await doc.embedFont(StandardFonts[name])
  const values = []
  for (let code = FIRST; code <= LAST; code += 1) {
    const width = font.widthOfTextAtSize(String.fromCharCode(code), 1000)
    if (!Number.isInteger(width)) {
      throw new Error(`${name} 的 U+${code.toString(16)} 宽度不是整数：${width}`)
    }
    values.push(width)
  }
  tables.push({ key, values })
}

console.log('// 由 scripts/gen-font-widths.mjs 生成，勿手改。')
console.log(`// 索引 = 字符码 - 0x${FIRST.toString(16)}，共 ${LAST - FIRST + 1} 项；宽度为每 em ×1000。`)
console.log('')
for (const { key, values } of tables) {
  console.log(`export const ${key}: readonly number[] = [`)
  console.log(rows(values))
  console.log(']')
  console.log('')
}
console.log(`export const FIRST_CODE = 0x${FIRST.toString(16)}`)
console.log(`export const LAST_CODE = 0x${LAST.toString(16)}`)