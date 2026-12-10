// O envelope do jogo: lacrado com um selo, e uma abertura charmosa (aba levanta, a carta sobe).
// Com `prefers-reduced-motion` tudo aparece direto, sem animação.
import { useEffect, useRef, useState } from 'react'
import { Ic } from '../../platform/components/ui'

export const ACENTO = '#8db6d8'

export function EnvStyles() {
  return (
    <style>{`
.enc-env{position:relative;width:100%;aspect-ratio:3/2;perspective:1000px}
.enc-corpo{position:absolute;inset:0;border-radius:14px;background:linear-gradient(165deg,#efe3cc,#d6c3a0);box-shadow:0 18px 30px -16px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,255,255,.35)}
.enc-carta{position:absolute;left:7%;right:7%;top:9%;bottom:12%;border-radius:8px;background:#fffaf0;box-shadow:0 2px 6px rgba(0,0,0,.18);z-index:2;display:grid;place-items:center;transition:transform .9s cubic-bezier(.3,.7,.2,1) .45s}
.enc-carta>div{width:100%}
.enc-carta i{display:block;height:5px;border-radius:3px;background:#e4d9c4;margin:7px auto;width:62%}
.enc-carta i:nth-child(2){width:48%}
.enc-frente{position:absolute;inset:0;z-index:4;border-radius:14px;background:linear-gradient(170deg,#e6d7b9,#cdb88f);clip-path:polygon(0 100%,0 34%,50% 68%,100% 34%,100% 100%)}
.enc-aba{position:absolute;left:0;right:0;top:0;height:68%;z-index:5;transform-origin:50% 0;transition:transform .75s cubic-bezier(.45,.05,.25,1),opacity .2s,z-index 0s .3s;background:linear-gradient(180deg,#f3e8d1,#dccaa5);clip-path:polygon(0 0,100% 0,50% 100%);border-radius:14px 14px 0 0}
.enc-selo{position:absolute;left:50%;top:47%;width:19%;aspect-ratio:1;margin:-9.5% 0 0 -9.5%;z-index:6;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#14293b;transition:opacity .3s,transform .5s;box-shadow:0 3px 8px rgba(0,0,0,.4),inset 0 0 0 3px rgba(255,255,255,.28)}
.enc-aberto .enc-aba{transform:rotateX(180deg);opacity:0;z-index:1;transition:transform .75s cubic-bezier(.45,.05,.25,1),opacity .35s ease .45s,z-index 0s .35s}
.enc-aberto .enc-carta{transform:translateY(-44%)}
.enc-aberto .enc-selo{opacity:0;transform:scale(1.5) rotate(20deg)}
.enc-sacode{animation:enc-sacode .5s ease-in-out}
@keyframes enc-sacode{0%,100%{transform:rotate(0)}25%{transform:rotate(-1.4deg)}75%{transform:rotate(1.4deg)}}
.enc-surge{animation:enc-surge .6s ease-out .75s both}
@keyframes enc-surge{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.enc-flutua{animation:enc-flutua 3.4s ease-in-out infinite}
@keyframes enc-flutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.enc-sem-anim .enc-aba,.enc-sem-anim .enc-carta,.enc-sem-anim .enc-selo,.enc-sem-anim .enc-surge{transition:none!important;animation:none!important}
@media (prefers-reduced-motion:reduce){
  .enc-aba,.enc-carta,.enc-selo{transition:none!important}
  .enc-sacode,.enc-surge,.enc-flutua{animation:none!important}
}`}</style>
  )
}

/** Envelope grande. `aberto` muda de falso para verdadeiro = a animação de abrir roda; se já nasce aberto, nasce sem animação. */
export function EnvelopeGrande({ numero, aberto, className = '', label }: { numero: number; aberto: boolean; className?: string; label?: string }) {
  const nasceu = useRef(aberto)
  return (
    <div className={`enc-env ${aberto ? 'enc-aberto' : 'enc-flutua'} ${nasceu.current && aberto ? 'enc-sem-anim' : ''} ${className}`} role="img" aria-label={label ?? (aberto ? `Envelope ${numero}, aberto` : `Envelope ${numero}, lacrado`)} data-aberto={aberto ? 'sim' : 'nao'}>
      <div className="enc-corpo" />
      <div className="enc-carta" aria-hidden><div><i /><i /><i /></div></div>
      <div className="enc-frente" />
      <div className="enc-aba" />
      <div className="enc-selo h-serif text-[1.6rem]" style={{ background: `radial-gradient(circle at 35% 30%, #b9d6ee, ${ACENTO} 60%, #5f8fb4)` }}>{numero}</div>
    </div>
  )
}

/** Envelope pequeno lacrado, para a fila de espera. */
export function EnvelopeMini({ numero, feito = false, atual = false }: { numero: number; feito?: boolean; atual?: boolean }) {
  return (
    <span className="relative grid h-[3.1rem] w-[4.2rem] shrink-0 place-items-center rounded-lg text-sm font-semibold" aria-label={`Envelope ${numero}${feito ? ', feito' : atual ? ', o da vez' : ', lacrado'}`}
      style={{ background: feito ? 'rgba(141,182,216,.16)' : 'linear-gradient(165deg,#efe3cc,#d6c3a0)', boxShadow: atual ? `0 0 0 2px ${ACENTO}` : 'inset 0 0 0 1px rgba(255,255,255,.25)', color: feito ? ACENTO : '#14293b' }}>
      <svg viewBox="0 0 48 34" className="absolute inset-0 h-full w-full" fill="none" stroke={feito ? ACENTO : 'rgba(80,60,30,.35)'} strokeWidth="1.2" aria-hidden><path d="M1.5 3 24 20 46.5 3" /></svg>
      <span className="relative z-10 mt-3 grid h-5 w-5 place-items-center rounded-full text-[0.7rem]" style={{ background: feito ? 'transparent' : ACENTO, color: feito ? ACENTO : '#14293b' }}>{feito ? <Ic name="check" className="h-3.5 w-3.5" /> : numero}</span>
    </span>
  )
}

/** Hook: true por alguns instantes depois que `ativo` vira verdadeiro (para a carta aparecer depois da animação). */
export function useRevelacao(ativo: boolean, ms = 0): boolean {
  const [ok, setOk] = useState(ativo && ms === 0)
  useEffect(() => {
    if (!ativo) { setOk(false); return }
    const id = setTimeout(() => setOk(true), ms)
    return () => clearTimeout(id)
  }, [ativo, ms])
  return ok
}
