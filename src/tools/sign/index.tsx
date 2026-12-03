import { useRef, useState } from 'react'
import { EditorShell } from '@/components/preview/editor-shell'
import { useAnnotate } from '@/components/preview/use-annotate'
import { SignaturePad, type SignaturePadHandle } from '@/components/signature-pad'
import { useSinglePdf } from '@/components/use-single-pdf'
import { keepCenter, nudgePlacement, type Overlay, type Placement } from '@/engines/ops/layout'
import { baseName } from '@/lib/format'
import { imageFileToPng, pngSize } from '@/lib/image'

type Signature = { bytes: Uint8Array; width: number; height: number }

const DEFAULT_PLACEMENT: Placement = { h: 'right', v: 'bottom', dxPt: 40, dyPt: 40, angle: 0 }

export function SignTool() {
  const pdf = useSinglePdf()
  const annotate = useAnnotate(pdf)
  const padRef = useRef<SignaturePadHandle>(null)
  const [drawn, setDrawn] = useState<Signature | null>(null)
  const [uploaded, setUploaded] = useState<Signature | null>(null)
  const [widthPt, setWidthPt] = useState(120)
  const [placement, setPlacement] = useState<Placement>(DEFAULT_PLACEMENT)

  const signature = uploaded ?? drawn
  const aspect = signature ? signature.height / signature.width : 0.34
  const heightPt = widthPt * aspect

  const overlay: Overlay = {
    kind: 'single',
    render: { kind: 'image', widthPt, heightPt, opacity: 1 },
    placement,
  }

  const panel = (
    <section className="rounded-card space-y-4 border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-medium text-neutral-700">签名</h2>

      <SignaturePad
        ref={padRef}
        onInkChange={(hasInk) => {
          if (!hasInk) {
            setDrawn(null)
            return
          }
          void padRef.current?.toPng().then(async (bytes) => {
            const size = await pngSize(bytes)
            setDrawn({ bytes, width: size.width, height: size.height })
          })
        }}
      />

      <label className="block space-y-2 text-sm">
        <span className="block font-medium text-neutral-700">或上传签名图片</span>
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            void imageFileToPng(file).then(async (bytes) => {
              const size = await pngSize(bytes)
              setUploaded({ bytes, width: size.width, height: size.height })
            })
          }}
          className="w-full text-xs"
        />
      </label>

      {uploaded && (
        <button
          type="button"
          className="text-xs text-blue-600 hover:underline"
          onClick={() => setUploaded(null)}
        >
          改用手写签名
        </button>
      )}

      <label className="block space-y-2 text-sm">
        <span className="flex items-center justify-between font-medium text-neutral-700">
          宽度 <span className="tabular-nums text-neutral-500">{Math.round(widthPt)} pt</span>
        </span>
        <input
          type="range"
          min={30}
          max={400}
          step={1}
          value={Math.round(widthPt)}
          onChange={(event) => setWidthPt(Number(event.target.value))}
          className="w-full"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="flex items-center justify-between font-medium text-neutral-700">
          旋转 <span className="tabular-nums text-neutral-500">{Math.round(placement.angle)}°</span>
        </span>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={Math.round(placement.angle)}
          onChange={(event) =>
            setPlacement((previous) => ({ ...previous, angle: Number(event.target.value) }))
          }
          className="w-full"
        />
      </label>

      <p className="text-xs text-neutral-500">
        在预览上拖动签名，拖右下角以中心为基点缩放，拖上方圆点旋转。
      </p>
    </section>
  )

  return (
    <EditorShell
      pdf={pdf}
      overlay={overlay}
      image={signature?.bytes ?? null}
      ready={signature !== null}
      exportLabel="签署并下载"
      panel={panel}
      onDrag={(dx, dy) => setPlacement((previous) => nudgePlacement(previous, dx, dy))}
      onResize={(width, geometry) => {
        const next = Math.min(Math.max(width, 20), 600)
        const nextPlacement = keepCenter(
          placement,
          geometry,
          { widthPt, heightPt },
          { widthPt: next, heightPt: next * aspect },
        )
        setWidthPt(next)
        setPlacement(nextPlacement)
      }}
      onRotate={(angle) => setPlacement((previous) => ({ ...previous, angle }))}
      result={annotate.result}
      onResetResult={annotate.reset}
      progress={annotate.progress}
      onExport={(pages) =>
        void annotate.submit(
          pages,
          overlay,
          signature?.bytes ?? null,
          `${baseName(pdf.file?.name ?? 'document')}-已签署.pdf`,
        )
      }
    />
  )
}