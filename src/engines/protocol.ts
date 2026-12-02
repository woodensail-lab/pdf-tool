import type { PdfErrorCode } from '@/lib/errors'
import type { SplitRange } from '@/engines/ops/ranges'

export type OutputFile = { name: string; buffer: ArrayBuffer }

export type WorkerRequest =
  | { id: number; op: 'inspect'; buffer: ArrayBuffer }
  | { id: number; op: 'merge'; buffers: ArrayBuffer[] }
  | { id: number; op: 'split'; buffer: ArrayBuffer; ranges: SplitRange[]; baseName: string }

export type WorkerResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'result'; pageCount: number | null; files: OutputFile[] }
  | { id: number; type: 'error'; code: PdfErrorCode; message: string }