// Compressão de fotos no aparelho: lado maior <= 1600 px, JPEG ~0,8. Respeita a orientação do EXIF.
export const MAX_SIDE = 1600
export const JPEG_QUALITY = 0.8

/** Tamanho final mantendo a proporção; nunca amplia. */
export function fitSize(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const big = Math.max(w, h)
  if (big <= max) return { w, h }
  const k = max / big
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

async function decode(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() }
    } catch { /* cai para <img> */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => {} }
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
}

/** Comprime uma foto escolhida/tirada. Lança erro se o arquivo não for uma imagem legível. */
export async function compressImage(file: Blob, opts: { maxSide?: number; quality?: number } = {}): Promise<Blob> {
  const { maxSide = MAX_SIDE, quality = JPEG_QUALITY } = opts
  const img = await decode(file)
  try {
    const { w, h } = fitSize(img.w, img.h, maxSide)
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas indisponível')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h) // PNG com transparência vira fundo branco no JPEG
    ctx.drawImage(img.src, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality))
    if (!blob) throw new Error('não consegui gerar o JPEG')
    return blob
  } finally { img.close() }
}
