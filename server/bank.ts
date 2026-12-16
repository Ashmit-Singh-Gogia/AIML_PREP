import { readFileSync } from 'node:fs'
import { topics } from '../shared/topics.ts'
import type { Question } from '../shared/game.ts'

export function readBank(): Question[] {
  return topics.flatMap((t) => {
    let rank = 0
    return readFileSync(new URL('../bank/' + t.id + '.psv', import.meta.url), 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const cells = line.split('|')
        const [id, pick, concept, stem, a, b, c, d, key, why, difficulty] = cells
        if (cells.length !== 11 || !['0', '1'].includes(pick) || !['A', 'B', 'C', 'D'].includes(key))
          throw Error('Malformed row ' + id)
        const options = [a, b, c, d].map((text, index) => ({ id: id + '-' + (index + 1), text }))
        const set = pick === '1' ? (++rank <= t.first ? 1 : 2) : 0
        return {
          id,
          topic: t.id,
          concept,
          stem,
          options,
          difficulty,
          set,
          answer: options['ABCD'.indexOf(key)].id,
          why,
        }
      })
  })
}
