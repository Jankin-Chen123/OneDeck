import { useRef, useState } from 'react'
import { Move, Minus, Plus, RotateCcw } from 'lucide-react'
import { Modal } from './Dialogs'
import { imageSpecs } from './images'

const { width: W, height: H, quality } = imageSpecs.art

export function Crop({
  bitmap,
  onDone,
  onCancel,
}: {
  bitmap: ImageBitmap
  onDone: (src: string) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number } | null>(null)
  const cover = Math.max(W / bitmap.width, H / bitmap.height)
  const contain = Math.min(W / bitmap.width, H / bitmap.height)
  // Start with the entire image if filling the card would discard over a quarter of it.
  const [fit, setFit] = useState(contain / cover < 0.75)
  const scale = fit ? contain : cover * zoom
  const w = scale * bitmap.width,
    h = scale * bitmap.height
  const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(v, limit))
  const x = fit ? 0 : clamp(pos.x, (w - W) / 2),
    y = fit ? 0 : clamp(pos.y, (h - H) / 2)
  function draw(canvas: HTMLCanvasElement | null) {
    ref.current = canvas
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#142143'
    ctx.fillRect(0, 0, W, H)
    if (fit) {
      // Sample the center at card ratio, so even a panorama has a bounded blur surface.
      const sw = W / cover,
        sh = H / cover
      ctx.save()
      ctx.filter = 'blur(32px) brightness(0.65)'
      ctx.drawImage(
        bitmap,
        (bitmap.width - sw) / 2,
        (bitmap.height - sh) / 2,
        sw,
        sh,
        -96,
        -61,
        W + 192,
        H + 122,
      )
      ctx.restore()
    }
    ctx.drawImage(bitmap, (W - w) / 2 + x, (H - h) / 2 + y, w, h)
  }
  return (
    <Modal title="调整取景" close={onCancel}>
      <p className="crop-size">
        原图 {bitmap.width} × {bitmap.height}　→　卡面 {W} × {H} px
        {scale > 1.001 && <span>原图需要放大，细节可能模糊</span>}
      </p>
      <canvas
        ref={draw}
        width={W}
        height={H}
        className="crop"
        data-fit={fit}
        tabIndex={fit ? -1 : 0}
        aria-label={fit ? '完整卡面预览' : '拖动或用方向键移动图片'}
        onPointerDown={(e) => {
          if (fit) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerMove={(e) => {
          if (fit || !drag.current) return
          const k = W / e.currentTarget.clientWidth
          setPos({
            x: clamp(x + (e.clientX - drag.current.x) * k, (w - W) / 2),
            y: clamp(y + (e.clientY - drag.current.y) * k, (h - H) / 2),
          })
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onKeyDown={(e) => {
          if (!fit && e.key.startsWith('Arrow')) {
            e.preventDefault()
            e.stopPropagation()
            setPos({
              x: x + (e.key === 'ArrowLeft' ? -25 : e.key === 'ArrowRight' ? 25 : 0),
              y: y + (e.key === 'ArrowUp' ? -25 : e.key === 'ArrowDown' ? 25 : 0),
            })
          }
        }}
      />
      {contain !== cover && (
        <div className="mode-options">
          <button type="button" aria-pressed={!fit} onClick={() => setFit(false)}>
            铺满卡面
          </button>
          <button type="button" aria-pressed={fit} onClick={() => setFit(true)}>
            保留全图
          </button>
        </div>
      )}
      {fit ? (
        <p className="fit-hint">已保留完整画面，空白处用原图虚化填充。</p>
      ) : (
        <>
          <div className="crop-help">
            <Move />
            拖动图片调整位置
            <button
              type="button"
              onClick={() => {
                setZoom(1)
                setPos({ x: 0, y: 0 })
              }}
            >
              <RotateCcw />
              重置
            </button>
          </div>
          <div className="zoom">
            <Minus />
            <input
              type="range"
              aria-label="图片缩放"
              min="1"
              max="4"
              step="0.01"
              value={zoom}
              onChange={(e) => {
                const z = +e.target.value
                setZoom(z)
                setPos({ x: (x * z) / zoom, y: (y * z) / zoom })
              }}
            />
            <Plus />
          </div>
        </>
      )}
      <button
        className="primary btn full"
        type="button"
        onClick={() => onDone(ref.current!.toDataURL('image/webp', quality))}
      >
        使用图片
      </button>
    </Modal>
  )
}
