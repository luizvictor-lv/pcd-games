import { useState } from 'react'
import { gameInfo } from '@/games/catalog'
import { inviteLink } from '@/services/invite'
import type { Room } from '@/types'

/** Código da sala e botões de convite. */
export function InviteCard({ room }: { room: Room }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const link = inviteLink(room.code)
  const inviteText = `Bora jogar ${gameInfo(room.gameType).title} no PCD Games! Entra na minha sala: ${link}`

  async function copy(what: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(what === 'code' ? room.code : link)
      setCopied(what)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      /* sem área de transferência */
    }
  }

  async function share() {
    if (!navigator.share) return copy('link')
    try {
      await navigator.share({ title: 'PCD Games', text: inviteText })
    } catch (e) {
      // Cancelou: não faz nada. Outro erro: pelo menos copia o link
      if ((e as Error)?.name !== 'AbortError') await copy('link')
    }
  }

  return (
    <section className="flex flex-col items-center gap-3 pt-2 text-center">
      <p className="font-semibold text-paper/85">Mande o link ou o código para a galera entrar</p>
      <button onClick={() => copy('code')} className="flex gap-1.5 active:scale-95" aria-label={`Copiar código ${room.code}`}>
        {room.code.split('').map((ch, i) => (
          <span key={i} className={`tile h-14 w-12 text-3xl ${i % 2 ? 'rotate-2' : '-rotate-2'}`}>
            {ch}
          </span>
        ))}
      </button>
      <p className="text-sm font-semibold text-paper/75">
        {copied === 'code' ? 'Código copiado ✓' : copied === 'link' ? 'Link copiado ✓' : 'Toque no código para copiar'}
      </p>
      <div className="grid w-full max-w-md grid-cols-2 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
          target="_blank"
          rel="noreferrer"
          className="btn !min-h-12 bg-mint text-base"
        >
          Chamar no WhatsApp
        </a>
        <button onClick={share} className="btn btn-paper !min-h-12 text-base">
          Compartilhar link
        </button>
      </div>
    </section>
  )
}
