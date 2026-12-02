import type { OutputFile, WorkerRequest, WorkerResponse } from '@/engines/protocol'
import type { SplitRange } from '@/engines/ops/ranges'
import { PdfToolError } from '@/lib/errors'

export type JobRequest =
  | { op: 'inspect'; buffer: ArrayBuffer }
  | { op: 'merge'; buffers: ArrayBuffer[] }
  | { op: 'split'; buffer: ArrayBuffer; ranges: SplitRange[]; baseName: string }

export type JobResult = { pageCount: number | null; files: OutputFile[] }

let worker: Worker | null = null
let sequence = 0

function getWorker(): Worker {
  worker ??= new Worker(new URL('../workers/write.worker.ts', import.meta.url), {
    type: 'module',
  })
  return worker
}

/** 取消 = 直接终止 worker；未完成的 Promise 会一直挂着，因此调用方要同时丢弃本地状态。 */
export function cancelJob(): void {
  worker?.terminate()
  worker = null
}

export function runJob(
  request: JobRequest,
  onProgress?: (done: number, total: number) => void,
): Promise<JobResult> {
  const id = sequence + 1
  sequence = id
  const target = getWorker()

  return new Promise<JobResult>((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener('message', handleMessage)
      target.removeEventListener('error', handleError)
    }

    function handleMessage(event: MessageEvent) {
      const data = event.data as WorkerResponse
      if (data.id !== id) return
      if (data.type === 'progress') {
        onProgress?.(data.done, data.total)
        return
      }
      cleanup()
      if (data.type === 'error') reject(new PdfToolError(data.code, data.message))
      else resolve({ pageCount: data.pageCount, files: data.files })
    }

    function handleError() {
      cleanup()
      reject(new PdfToolError('WORKER_FAILED'))
    }

    target.addEventListener('message', handleMessage)
    target.addEventListener('error', handleError)

    const message: WorkerRequest = { ...request, id }
    target.postMessage(message, transferables(request))
  })
}

function transferables(request: JobRequest): Transferable[] {
  return request.op === 'merge' ? request.buffers : [request.buffer]
}