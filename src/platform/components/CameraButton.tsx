import { useEffect, useRef, useState } from 'react'
import { compressImage } from '../../lib/image'
import { Ic } from './ui'

/**
 * Tira ou escolhe uma foto, comprime no aparelho (<= 1600 px, JPEG ~0,8) e mostra a prévia.
 * Devolve o Blob já comprimido em `onChange` (ou null se a pessoa remover).
 * Testes E2E: `page.getByTestId('camera-input').setInputFiles(...)` (câmera) ou `camera-galeria-input`.
 */
export default function CameraButton({
  onChange, label = 'Tirar foto', retakeLabel = 'Trocar foto', gallery = true, disabled = false, hint, className = '',
}: {
  onChange: (blob: Blob | null) => void
  label?: string; retakeLabel?: string
  /** Mostra também "Escolher da galeria" (o input com `capture` abre direto a câmera no celular). */
  gallery?: boolean; disabled?: boolean; hint?: string; className?: string
}) {
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [kb, setKb] = useState(0)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const pick = async (file: File | undefined) => {
    if (!file) return
    setErr(''); setBusy(true)
    try {
      const blob = await compressImage(file)
      setPreview(URL.createObjectURL(blob)); setKb(Math.round(blob.size / 1024))
      onChange(blob)
    } catch {
      setErr('Não consegui abrir essa foto. Tente outra.')
    } finally {
      setBusy(false)
      if (cam.current) cam.current.value = ''
      if (gal.current) gal.current.value = ''
    }
  }
  const remove = () => { setPreview(null); onChange(null) }

  return (
    <div className={className} data-testid="camera">
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden data-testid="camera-input" onChange={(e) => void pick(e.target.files?.[0])} />
      <input ref={gal} type="file" accept="image/*" hidden data-testid="camera-galeria-input" onChange={(e) => void pick(e.target.files?.[0])} />
      {preview ? (
        <div className="panel overflow-hidden">
          <img src={preview} alt="Prévia da foto" className="max-h-72 w-full object-cover" data-testid="camera-previa" />
          <div className="flex items-center justify-between gap-2 p-3">
            <span className="text-xs text-creme-mute">{kb} KB</span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || busy} onClick={() => cam.current?.click()}>{retakeLabel}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || busy} onClick={remove} aria-label="Remover foto">Remover</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <button type="button" className="btn btn-ghost" disabled={disabled || busy} onClick={() => cam.current?.click()} data-testid="camera-botao">
            <Ic name="camera" className="h-5 w-5" />{busy ? 'Preparando a foto…' : label}
          </button>
          {gallery && (
            <button type="button" className="mx-auto block min-h-[3rem] px-3 text-sm text-creme-dim underline-offset-4 hover:underline" disabled={disabled || busy} onClick={() => gal.current?.click()}>
              Escolher da galeria
            </button>
          )}
        </div>
      )}
      {hint && !preview && <p className="mt-1 text-center text-xs text-creme-mute">{hint}</p>}
      {err && <p role="alert" className="mt-2 text-center text-sm text-coral">{err}</p>}
    </div>
  )
}
