import { Button } from '@/components/ui'

export function JoinForm({
  code,
  onCode,
  onJoin,
  loading,
  disabled,
}: {
  code: string
  onCode: (v: string) => void
  onJoin: () => void
  loading: boolean
  disabled: boolean
}) {
  return (
    <div className="flex flex-col gap-3 md:mx-auto md:w-full md:max-w-md">
      <input
        aria-label="Código da sala"
        value={code}
        onChange={(e) =>
          onCode(
            e.target.value
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 5),
          )
        }
        placeholder="ABCDE"
        inputMode="text"
        autoCapitalize="characters"
        autoCorrect="off"
        className="field text-center text-3xl font-extrabold tracking-[0.35em]"
      />
      <Button onClick={onJoin} loading={loading} disabled={disabled || code.length !== 5}>
        Entrar na sala
      </Button>
    </div>
  )
}
