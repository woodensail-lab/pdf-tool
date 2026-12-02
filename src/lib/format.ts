export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatPageCount(count: number): string {
  return `共 ${count} 页`
}

/** 去掉扩展名，用于生成输出文件名。 */
export function baseName(filename: string): string {
  return filename.replace(/\.[^./\\]+$/, '')
}