const raster = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/avif': 'AVIF',
}

export const imageSpecs = {
  art: { label: '卡面', mb: 15, width: 1440, height: 908, quality: 0.9, types: raster },
  logo: {
    label: 'Logo',
    mb: 8,
    width: 900,
    height: 420,
    quality: 0.98,
    types: { ...raster, 'image/svg+xml': 'SVG' },
  },
}

export type ImageKind = keyof typeof imageSpecs

export function imageHint(kind: ImageKind) {
  const { width, height, mb, types } = imageSpecs[kind]
  const size = (kind === 'art' ? '建议 ' : '输出上限 ') + width + ' × ' + height + ' px'
  return size + ' · ≤ ' + mb + ' MB · ' + Object.values(types).join('、')
}

export function checkImage(file: File, kind: ImageKind) {
  const { label, mb, types } = imageSpecs[kind]
  if (!Object.hasOwn(types, file.type)) return label + '仅支持 ' + Object.values(types).join('、')
  if (file.size > mb * 1024 * 1024) return label + '不能超过 ' + mb + ' MB，请压缩后再试'
  if (!file.size) return '图片为空，请重新选择'
}

// Decode SVG only as an image. Never insert user markup into the document.
export async function fitLogo(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const { naturalWidth: w, naturalHeight: h } = img
    if (!w || !h) throw Error()
    const { width, height, quality } = imageSpecs.logo
    const scale = Math.min(width / w, height / h, file.type === 'image/svg+xml' ? Infinity : 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}
