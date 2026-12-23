import { useRef, useState } from 'react'
import { Move, Minus, Plus, RotateCcw } from 'lucide-react'
import { Modal } from './Dialogs'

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
  const W = 1440,
    H = 908
  const scale = Math.max(W / bitmap.width, H / bitmap.height) * zoom
  const w = scale * bitmap.width,
    h = scale * bitmap.height
  const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(v, limit))
  const x = clamp(pos.x, (w - W) / 2),
    y = clamp(pos.y, (h - H) / 2)
  function draw(canvas: HTMLCanvasElement | null) {
    ref.current = canvas
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#142143'
    ctx.fillRect(0, 0, W, H)
    ctx.drawImage(bitmap, (W - w) / 2 + x, (H - h) / 2 + y, w, h)
  }
  return (
    <Modal title="调整取景" close={onCancel}>
      <canvas
        ref={draw}
        width={W}
        height={H}
        className="crop"
        tabIndex={0}
        aria-label="拖动或用方向键移动图片"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const k = W / e.currentTarget.clientWidth
          setPos({
            x: clamp(x + (e.clientX - drag.current.x) * k, (w - W) / 2),
            y: clamp(y + (e.clientY - drag.current.y) * k, (h - H) / 2),
          })
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onKeyDown={(e) => {
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            e.stopPropagation()
            setPos({
              x: x + (e.key === 'ArrowLeft' ? -25 : e.key === 'ArrowRight' ? 25 : 0),
              y: y + (e.key === 'ArrowUp' ? -25 : e.key === 'ArrowDown' ? 25 : 0),
            })
          }
        }}
      />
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
      <button
        className="primary btn full"
        type="button"
        onClick={() => onDone(ref.current!.toDataURL('image/webp', 0.9))}
      >
        使用图片
      </button>
    </Modal>
  )
}
