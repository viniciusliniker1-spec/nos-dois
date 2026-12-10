import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../store'
import CameraButton from '../components/CameraButton'
import SecretBadge from '../components/SecretBadge'
import PhotoImg from '../components/PhotoImg'
import { TopBar } from '../components/ui'
import { useSecrets, usePhotos } from '../../lib/hooks'

/**
 * Laboratório (só no modo demo, rota #/lab, sem link no app): exercita CameraButton, SecretBadge,
 * segredos e fotos. Serve de exemplo vivo para quem for fazer um jogo e de alvo do E2E da fundação.
 */
export default function Lab() {
  const nav = useNavigate()
  const { adapter, me } = useApp()
  const [blob, setBlob] = useState<Blob | null>(null)
  const [secret, setSecret] = useState(true)
  const [text, setText] = useState('')
  const sec = useSecrets<{ texto: string }>('detetive', 'lab')
  const photos = usePhotos('detetive', 'lab')
  return (
    <main className="page page-nonav" data-testid="lab">
      <TopBar back={() => nav('/')} title="Laboratório" />
      <section className="panel space-y-3 p-5">
        <h2 className="h-serif text-xl">Segredo</h2>
        <SecretBadge sent={sec.sent} revealed={sec.revealed} verb={['enviou', 'enviaram']} />
        <input className="input" data-testid="lab-texto" value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva um segredo" />
        <button className="btn btn-ghost" data-testid="lab-enviar" disabled={!text.trim()} onClick={() => sec.put({ texto: text.trim() })}>Enviar segredo</button>
        <p className="text-sm text-creme-dim" data-testid="lab-meu">Meu: {sec.mine?.texto ?? '—'}</p>
        <p className="text-sm text-creme-dim" data-testid="lab-revelado">{sec.revealed ? Object.entries(sec.all).map(([id, v]) => `${id === me?.id ? 'eu' : 'outro'}: ${v.texto}`).join(' | ') : 'Ainda trancado'}</p>
      </section>
      <section className="panel mt-4 space-y-3 p-5">
        <h2 className="h-serif text-xl">Foto</h2>
        <label className="flex min-h-[3rem] items-center gap-3 text-[0.95rem]"><input type="checkbox" className="h-5 w-5" checked={secret} onChange={(e) => setSecret(e.target.checked)} data-testid="lab-secreta" />Foto secreta (só aparece para o outro depois da revelação)</label>
        <CameraButton onChange={setBlob} />
        <button className="btn btn-primary" data-testid="lab-foto-enviar" disabled={!blob} onClick={() => blob && adapter.uploadPhoto('detetive', 'lab', blob, { secret })}>Guardar foto</button>
        <div className="grid grid-cols-3 gap-1.5" data-testid="lab-fotos">
          {(photos ?? []).map((p) => <PhotoImg key={p.id} photo={p} className="aspect-square rounded-xl" />)}
        </div>
      </section>
    </main>
  )
}
