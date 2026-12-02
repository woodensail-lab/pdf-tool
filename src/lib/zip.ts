import { zip } from 'fflate'

export type ZipEntry = { name: string; data: Uint8Array }

/**
 * 打包成 ZIP。PDF 本身已压缩，所以存而不压（level 0），速度最快。
 */
export function zipFiles(entries: ZipEntry[]): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {}
  for (const entry of entries) files[entry.name] = entry.data

  return new Promise((resolve, reject) => {
    zip(files, { level: 0 }, (error, data) => {
      if (error) reject(error)
      else resolve(data)
    })
  })
}