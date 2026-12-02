import type { PdfErrorCode } from '@/lib/errors'
import type { SplitRange } from '@/engines/ops/ranges'
import type { ImageKind, PageSizeOption } from '@/engines/ops/images'
import type { NumberPosition } from '@/engines/ops/page-numbers'
import type { RotationAngle } from '@/engines/ops/pages'

export type OutputFile = { name: string; buffer: ArrayBuffer }

export type ImagePayload = { buffer: ArrayBuffer; kind: ImageKind }

export type RasterPayload = { buffer: ArrayBuffer; widthPt: number; heightPt: number }

export type WorkerRequest =
  | { id: number; op: 'inspect'; buffer: ArrayBuffer }
  | { id: number; op: 'merge'; buffers: ArrayBuffer[] }
  | { id: number; op: 'split'; buffer: ArrayBuffer; ranges: SplitRange[]; baseName: string }
  | { id: number; op: 'delete-pages'; buffer: ArrayBuffer; pages: number[] }
  | { id: number; op: 'extract-pages'; buffer: ArrayBuffer; pages: number[]; baseName: string }
  | { id: number; op: 'rotate-pages'; buffer: ArrayBuffer; pages: number[] | null; angle: RotationAngle }
  | {
      id: number
      op: 'images-to-pdf'
      images: ImagePayload[]
      pageSize: PageSizeOption
      margin: number
    }
  | { id: number; op: 'assemble-images'; pages: RasterPayload[]; baseName: string }
  | {
      id: number
      op: 'text-watermark'
      buffer: ArrayBuffer
      text: string
      opacity: number
      angle: number
      size: number
    }
  | {
      id: number
      op: 'image-watermark'
      buffer: ArrayBuffer
      image: ArrayBuffer
      opacity: number
      angle: number
      scale: number
    }
  | {
      id: number
      op: 'page-numbers'
      buffer: ArrayBuffer
      position: NumberPosition
      startAt: number
      fontSize: number
      format: 'n' | 'n-of-total'
    }
  | {
      id: number
      op: 'encrypt'
      buffer: ArrayBuffer
      userPassword: string
      ownerPassword: string
    }
  | { id: number; op: 'decrypt'; buffer: ArrayBuffer; password: string }
  | {
      id: number
      op: 'stamp-image'
      buffer: ArrayBuffer
      image: ArrayBuffer
      page: number | 'last'
      xPct: number
      yPct: number
      widthPct: number
    }

export type WorkerResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'result'; pageCount: number | null; files: OutputFile[] }
  | { id: number; type: 'error'; code: PdfErrorCode; message: string }

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

/** 主线程侧发起任务时的形状（id 由客户端生成）。 */
export type JobRequest = DistributiveOmit<WorkerRequest, 'id'>