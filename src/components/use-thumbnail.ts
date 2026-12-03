import { useEffect, useState } from 'react'
import { renderThumbnail } from '@/engines/render'

/** 缩略图懒加载：进入视口附近才渲染，离开后不再重复请求（渲染结果按页缓存）。 */
export function useThumbnail(fileKey: string, data: Uint8Array, page: number) {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!element || visible) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true)
      },
      { rootMargin: '300px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, visible])

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    renderThumbnail(fileKey, data, page)
      .then((rendered) => {
        if (!cancelled) setUrl(rendered)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [visible, fileKey, data, page])

  return { ref: setElement, url, failed }
}
