import { normalize } from '@/lib/text'
import type { AiVerdict, StopAnswerDoc, StopResult, StopVoteDoc } from '@/types'

/** Regras de pontuação do Stop: 10 válida e única · 5 repetida · 0 inválida. */
export function scoreStopRound(
  letter: string,
  themes: string[],
  answers: StopAnswerDoc[],
  votes: StopVoteDoc[],
  ai: Record<string, AiVerdict> = {},
): Record<string, { result: StopResult; points: number }> {
  const L = normalize(letter)
  const results: Record<string, { result: StopResult; points: number }> = {}

  for (const a of answers) {
    for (const theme of themes) {
      const key = `${a.playerId}|${theme}`
      const w = normalize(a.answers[theme] ?? '')
      let result: StopResult
      if (!w || w[0] !== L) {
        result = 'invalid'
      } else {
        let valid = 0
        let invalid = 0
        let dup = 0
        // Palavra igual, resultado igual: o voto conta para todos que a escreveram
        const owners = answers.filter((x) => normalize(x.answers[theme] ?? '') === w).map((x) => x.playerId)
        for (const v of votes) {
          const voted = owners.find((id) => id !== v.voterId && v.votes[`${id}|${theme}`])
          const vote = voted && v.votes[`${voted}|${theme}`]
          if (vote === 'valid') valid++
          else if (vote === 'invalid') invalid++
          else if (vote === 'duplicate') dup++
        }
        const verdict = ai[`${theme}|${w}`]
        if (invalid > valid + dup) result = 'invalid'
        else if (valid + invalid + dup === 0 && verdict?.valid === false) result = 'invalid'
        else if (dup > valid + invalid) result = 'duplicate'
        else result = 'valid'
      }
      results[key] = { result, points: 0 }
    }
  }

  // Mesma palavra no mesmo tema = repetida
  for (const theme of themes) {
    const count = new Map<string, number>()
    for (const a of answers) {
      const r = results[`${a.playerId}|${theme}`]
      if (r && r.result !== 'invalid') {
        const w = normalize(a.answers[theme] ?? '')
        count.set(w, (count.get(w) ?? 0) + 1)
      }
    }
    for (const a of answers) {
      const r = results[`${a.playerId}|${theme}`]
      const w = normalize(a.answers[theme] ?? '')
      if (r && r.result === 'valid' && (count.get(w) ?? 0) > 1) r.result = 'duplicate'
    }
  }

  for (const r of Object.values(results)) r.points = r.result === 'valid' ? 10 : r.result === 'duplicate' ? 5 : 0
  return results
}
