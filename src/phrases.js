// Curated two-word phrases. Keys are the phrase's two words in alphabetical
// order, so "taco cat" and "cat taco" share one key and only the vetted wording
// is ever displayed.
import phrasesText from './data/phrases.txt?raw'

export const PHRASES = new Map()

for (const line of phrasesText.split('\n')) {
  const phrase = line.trim().toLowerCase()
  if (!phrase || phrase.startsWith('#')) continue
  const words = phrase.split(/\s+/)
  if (words.length !== 2) continue
  const key = [...words].sort().join(' ')
  if (!PHRASES.has(key)) PHRASES.set(key, phrase)
}
