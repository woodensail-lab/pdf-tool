import { PDFDocument } from '@cantoo/pdf-lib'
import type { WorkerRequest, WorkerResponse } from '@/engines/protocol'
import { mergePdfs } from '@/engines/ops/merge'
import { splitPdf } from '@/engines/ops/split'
import { PdfToolError, toPdfError } from '@/lib/errors'

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse) => void
}

const scope = globalThis as unknown as WorkerScope

async function handle(request: WorkerRequest): Promise<WorkerResponse> {
  const progress = (done: number, total: number) =>
    scope.postMessage({ id: request.id, type: 'progress', done, total })

  if (request.op === 'inspect') {
    try {
      const doc = await PDFDocument.load(new Uint8Array(request.buffer), {
        updateMetadata: false,
      })
      return { id: request.id, type: 'result', pageCount: doc.getPageCount(), files: [] }
    } catch (error) {
      throw toPdfError(error)
    }
  }

  if (request.op === 'merge') {
    const bytes = await mergePdfs(
      request.buffers.map((buffer) => new Uint8Array(buffer)),
      progress,
    )
    return { id: request.id, type: 'result', pageCount: null, files: [{ name: 'merged.pdf', buffer: bytes.buffer as ArrayBuffer }] }
  }

  const outputs = await splitPdf(
    new Uint8Array(request.buffer),
    request.ranges,
    request.baseName,
  )
  return {
    id: request.id,
    type: 'result',
    pageCount: null,
    files: outputs.map((output) => ({
      name: output.name,
      buffer: output.data.buffer as ArrayBuffer,
    })),
  }
}

scope.onmessage = (event) => {
  void handle(event.data)
    .then((response) => scope.postMessage(response))
    .catch((error: unknown) => {
      const pdfError = error instanceof PdfToolError ? error : toPdfError(error)
      scope.postMessage({
        id: event.data.id,
        type: 'error',
        code: pdfError.code,
        message: pdfError.message,
      })
    })
}