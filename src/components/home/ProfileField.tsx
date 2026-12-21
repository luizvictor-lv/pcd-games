import { useState } from 'react'
import { AVATARS, myAvatar, saveAvatar } from '@/services/profile'

/** Avatar e apelido. */
export function ProfileField({ nickname, onNickname }: { nickname: string; onNickname: (v: string) => void }) {
  const [avatar, setAvatar] = useState(myAvatar())
  const [picking, setPicking] = useState(false)

  function pick(a: string) {
    setAvatar(a)
    saveAvatar(a)
    setPicking(false)
  }

  return (
    <div>
      <label htmlFor="nick" className="mb-1.5 block font-bold">
        Como te chamam?
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setPicking((v) => !v)}
          className="flex h-[3.4rem] w-[3.4rem] shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink bg-sun text-3xl"
          aria-label={`Avatar ${avatar}. Toque para trocar`}
          aria-expanded={picking}
        >
          {avatar}
        </button>
        <input
          id="nick"
          value={nickname}
          maxLength={20}
          autoComplete="nickname"
          onChange={(e) => onNickname(e.target.value)}
          placeholder="Seu apelido"
          className="field"
        />
      </div>
      {picking && (
        <div
          className="animate-pop mt-2 grid grid-cols-6 gap-1.5 rounded-xl border-[2.5px] border-ink bg-paper-2 p-2"
          role="listbox"
          aria-label="Escolha seu avatar"
        >
          {AVATARS.map((a) => (
            <button
              key={a}
              role="option"
              aria-selected={a === avatar}
              onClick={() => pick(a)}
              className={`flex aspect-square items-center justify-center rounded-lg text-2xl ${a === avatar ? 'bg-sun ring-2 ring-ink' : 'bg-paper'}`}
            >
              {a}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
