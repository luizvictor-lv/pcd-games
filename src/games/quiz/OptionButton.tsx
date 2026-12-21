import type { OptionLook } from '@/games/quiz/optionLook'

const LETTERS = ['A', 'B', 'C', 'D']
const BADGES = ['bg-sky', 'bg-sun', 'bg-mint', 'bg-coral']
const LOOKS: Record<OptionLook, string> = {
  normal: 'bg-paper',
  chosen: 'bg-sun',
  right: 'bg-mint',
  wrong: 'bg-coral !text-paper',
  dim: 'bg-paper',
}

export function OptionButton({
  index,
  text,
  isTrueFalse,
  look,
  disabled,
  onClick,
}: {
  index: number
  text: string
  isTrueFalse: boolean
  look: OptionLook
  disabled: boolean
  onClick: () => void
}) {
  const badge = isTrueFalse ? (index === 0 ? 'bg-mint' : 'bg-coral') : BADGES[index % 4]
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`btn !min-h-16 !justify-start gap-3 text-left text-lg md:!min-h-20 md:text-xl disabled:!opacity-100 ${LOOKS[look]}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink font-extrabold text-ink ${badge}`}>
        {isTrueFalse ? (index === 0 ? '✓' : '✗') : LETTERS[index]}
      </span>
      <span className="flex-1 break-words">{text}</span>
      {look === 'right' && (
        <span className="text-xl" aria-label="correta">
          ✔
        </span>
      )}
      {look === 'wrong' && (
        <span className="text-xl" aria-label="errada">
          ✘
        </span>
      )}
    </button>
  )
}
