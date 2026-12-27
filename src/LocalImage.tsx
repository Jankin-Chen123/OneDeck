import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Import } from 'lucide-react'
import { toast } from 'sonner'
import './images.css'
import { Crop } from './Crop'
import { checkImage, fitLogo, imageHint, imageSpecs, type ImageKind } from './images'

export function LocalImage({
  kind,
  onChange,
}: {
  kind: ImageKind
  onChange: (src: string, name: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [bitmap, setBitmap] = useState<ImageBitmap>()
  const [busy, setBusy] = useState(false)
  const { label, types } = imageSpecs[kind]
  useEffect(() => () => bitmap?.close(), [bitmap])

  async function select(file: File) {
    const error = checkImage(file, kind)
    if (error) return void toast.error(error, { duration: 4000 })
    setBusy(true)
    try {
      if (kind === 'art') {
        const image = await createImageBitmap(file)
        if (input.current) setBitmap(image)
        else image.close()
      } else {
        const src = await fitLogo(file)
        if (input.current) onChange(src, file.name.replace(/\.[^.]+$/, '').slice(0, 40))
      }
    } catch {
      if (input.current) toast.error('无法读取图片，请检查文件是否损坏或换一种格式')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <input
        hidden
        type="file"
        ref={input}
        accept={Object.keys(types).join(',')}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void select(file)
        }}
      />
      <button
        className="btn secondary upload"
        type="button"
        title={imageHint(kind)}
        aria-description={imageHint(kind)}
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {kind === 'art' ? <ImagePlus /> : <Import />}
        {busy ? '处理中…' : kind === 'art' ? '导入卡面' : '导入 Logo'}
      </button>
      {bitmap && (
        <Crop
          bitmap={bitmap}
          onCancel={() => setBitmap(undefined)}
          onDone={(src) => {
            setBitmap(undefined)
            onChange(src, '我的' + label)
          }}
        />
      )}
    </>
  )
}
