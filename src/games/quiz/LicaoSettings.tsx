import { useState } from 'react'
import { SettingsCard } from '@/components/game/SettingsCard'
import { Button, ChipPicker, Stepper, Toggle } from '@/components/ui'
import { LicaoReview } from '@/games/quiz/LicaoReview'
import { currentLesson, lessonById, READY_LESSONS, reviewDay } from '@/games/quiz/data/licaoData'
import { MIN_APPROVED, reviewOf, withLesson } from '@/games/quiz/licao'
import type { GameSettingsProps } from '@/games/types'
import type { LicaoConfig } from '@/types'

const day = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
const label = (n: number) => `Lição ${n}`

export function LicaoSettings({ config, editable, onChange }: GameSettingsProps<LicaoConfig>) {
  const [reviewing, setReviewing] = useState(false)
  const lesson = lessonById(config.lesson)
  const review = reviewOf(config)
  const week = currentLesson()

  return (
    <SettingsCard
      title="Professor da classe"
      description="O anfitrião é o professor: certifica as perguntas antes, conduz o quiz e passa cada pergunta. Ele não disputa pontos com a classe."
    >
      <div className="rounded-xl bg-paper-2 px-3 py-3">
        <p className="text-sm font-semibold text-soft">
          {label(lesson.number)} · recapitulação no sábado, {day(reviewDay(lesson))}
        </p>
        <p className="text-lg leading-tight font-extrabold">{lesson.title}</p>
        {lesson.link && (
          <a href={lesson.link} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 text-sm font-bold underline">
            Abrir a lição na CPB
          </a>
        )}
      </div>
      {editable && week && week.id !== lesson.id && !week.questions.length && (
        <p className="text-sm font-semibold text-soft">As perguntas da {label(week.number)}, desta semana, ainda não estão prontas.</p>
      )}
      {READY_LESSONS.length > 1 && (
        <ChipPicker
          label="Lição"
          options={READY_LESSONS.map((l) => label(l.number))}
          selected={[label(lesson.number)]}
          onToggle={(t) => onChange(withLesson(config, READY_LESSONS.find((l) => label(l.number) === t)!.id))}
          disabled={!editable}
        />
      )}

      <div role="status" className={`rounded-xl border-2 border-ink px-3 py-3 ${review.certified ? 'bg-mint' : 'bg-sun'}`}>
        <p className="font-extrabold">{review.certified ? `✓ ${review.approved.length} perguntas certificadas` : 'Perguntas ainda não certificadas'}</p>
        <p className="text-sm font-medium">
          {review.certified
            ? 'Só elas entram no quiz.'
            : editable
              ? 'Leia cada uma e escolha as que podem entrar.'
              : 'O professor está revisando antes de começar.'}
        </p>
      </div>
      {editable && (
        <Button variant={review.certified ? 'secondary' : 'primary'} onClick={() => setReviewing(true)}>
          {review.certified ? 'Revisar de novo' : 'Revisar perguntas'}
        </Button>
      )}

      {review.certified && (
        <Stepper
          label="Perguntas"
          value={Math.min(config.rounds, review.approved.length)}
          min={MIN_APPROVED}
          max={review.approved.length}
          disabled={!editable}
          onChange={(rounds) => onChange({ ...config, rounds })}
        />
      )}
      <Stepper
        label="Tempo por pergunta"
        value={config.seconds}
        min={15}
        max={90}
        step={5}
        suffix="s"
        disabled={!editable}
        onChange={(seconds) => onChange({ ...config, seconds })}
      />
      <Toggle
        label="Brincadeiras com quem erra"
        hint="Com visitantes na classe, talvez seja melhor desligar."
        checked={config.jokes}
        disabled={!editable}
        onChange={(jokes) => onChange({ ...config, jokes })}
      />

      {reviewing && editable && (
        <LicaoReview
          key={lesson.id}
          lesson={lesson}
          onClose={() => setReviewing(false)}
          onCertify={(r) => {
            setReviewing(false)
            onChange({ ...config, ...r, rounds: Math.min(Math.max(config.rounds, MIN_APPROVED), r.approved.length) })
          }}
        />
      )}
    </SettingsCard>
  )
}
