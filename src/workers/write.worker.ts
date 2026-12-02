import { PDFDocument } from '@cantoo/pdf-lib'
import type { OutputFile, WorkerRequest, WorkerResponse } from '@/engines/protocol'
import { assembleRasterPdf, imagesToPdf } from '@/engines/ops/images'
import { mergePdfs } from '@/engines/ops/merge'
import { addPageNumbers } from '@/engines/ops/page-numbers'
import { deletePages, extractPages, rotatePages } from '@/engines/ops/pages'
import { decryptPdf, encryptPdf } from '@/engines/ops/security'
import { stampImage } from '@/engines/ops/sign'
import { splitPdf } from '@/engines/ops/split'
import { addImageWatermark, addTextWatermark } from '@/engines/ops/watermark'
import { PdfToolError, toPdfError } from '@/lib/errors'

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse) => void
}

const scope = globalThis as unknown as WorkerScope

function toOutputs(id: number, bytes: Uint8Array, name: string): WorkerResponse {
  const files: OutputFile[] = [{ name, buffer: bytes.buffer as ArrayBuffer }]
  return { id, type: 'result', pageCount: null, files }
}

async function pageCountOf(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  return doc.getPageCount()
}

async function handle(request: WorkerRequest): Promise<WorkerResponse> {
  const progress = (done: number, total: number) =>
    scope.postMessage({ id: request.id, type: 'progress', done, total })

  switch (request.op) {
    case 'inspect': {
      const pageCount = await pageCountOf(new Uint8Array(request.buffer))
      return { id: request.id, type: 'result', pageCount, files: [] }
    }
    case 'merge': {
      const bytes = await mergePdfs(
        request.buffers.map((buffer) => new Uint8Array(buffer)),
        progress,
      )
      return toOutputs(request.id, bytes, 'merged.pdf')
    }
    case 'split': {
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
    case 'delete-pages': {
      const bytes = await deletePages(new Uint8Array(request.buffer), request.pages)
      return toOutputs(request.id, bytes, '已删除页面.pdf')
    }
    case 'extract-pages': {
      const bytes = await extractPages(new Uint8Array(request.buffer), request.pages)
      return toOutputs(request.id, bytes, `${request.baseName}-提取.pdf`)
    }
    case 'rotate-pages': {
      const bytes = await rotatePages(
        new Uint8Array(request.buffer),
        request.pages,
        request.angle,
      )
      return toOutputs(request.id, bytes, '已旋转.pdf')
    }
    case 'images-to-pdf': {
      const bytes = await imagesToPdf(
        request.images.map((image) => ({
          bytes: new Uint8Array(image.buffer),
          kind: image.kind,
        })),
        { pageSize: request.pageSize, margin: request.margin },
      )
      return toOutputs(request.id, bytes, '图片合集.pdf')
    }
    case 'assemble-images': {
      const bytes = await assembleRasterPdf(
        request.pages.map((page) => ({
          jpeg: new Uint8Array(page.buffer),
          widthPt: page.widthPt,
          heightPt: page.heightPt,
        })),
      )
      return toOutputs(request.id, bytes, `${request.baseName}-压缩.pdf`)
    }
    case 'text-watermark': {
      const bytes = await addTextWatermark(new Uint8Array(request.buffer), {
        text: request.text,
        opacity: request.opacity,
        angle: request.angle,
        size: request.size,
      })
      return toOutputs(request.id, bytes, '已加水印.pdf')
    }
    case 'image-watermark': {
      const bytes = await addImageWatermark(
        new Uint8Array(request.buffer),
        new Uint8Array(request.image),
        { opacity: request.opacity, angle: request.angle, scale: request.scale },
      )
      return toOutputs(request.id, bytes, '已加水印.pdf')
    }
    case 'page-numbers': {
      const bytes = await addPageNumbers(new Uint8Array(request.buffer), {
        position: request.position,
        startAt: request.startAt,
        fontSize: request.fontSize,
        format: request.format,
      })
      return toOutputs(request.id, bytes, '已加页码.pdf')
    }
    case 'encrypt': {
      const bytes = await encryptPdf(new Uint8Array(request.buffer), {
        userPassword: request.userPassword,
        ownerPassword: request.ownerPassword,
      })
      return toOutputs(request.id, bytes, '已加密.pdf')
    }
    case 'decrypt': {
      const bytes = await decryptPdf(new Uint8Array(request.buffer), request.password)
      return toOutputs(request.id, bytes, '已解密.pdf')
    }
    case 'stamp-image': {
      const bytes = await stampImage(
        new Uint8Array(request.buffer),
        new Uint8Array(request.image),
        {
          page: request.page,
          xPct: request.xPct,
          yPct: request.yPct,
          widthPct: request.widthPct,
        },
      )
      return toOutputs(request.id, bytes, '已签署.pdf')
    }
    default:
      throw new PdfToolError('WORKER_FAILED')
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