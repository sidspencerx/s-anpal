// Bundled English word index. The word list is a common-English list; each entry
// is stored under its sorted letters so anagram matches are a single lookup.
import wordsText from './data/words.txt?raw'

// Only familiar two-letter words take part in phrase results; the raw list also
// contains abbreviations and interjections that read as noise.
export const COMMON_TWO_LETTER = new Set(
  'am an as at be by do go he hi if in is it me my no of ok on or so to up us we ax ox ex ah oh ha id ad la ma pa'.split(' '),
)

// Abbreviations and fragments that survive the common list but are not words
// people expect to see in an anagram.
const EXCLUDED = new Set(['att', 'carr', 'ins', 'est', 'rec', 'tel', 'bldg', 'acct'])

const words = []
for (const line of wordsText.split('\n')) {
  const word = line.trim()
  if (!word || word.startsWith('#')) continue
  if (!/^[a-z]+$/.test(word) || word.length > 14 || EXCLUDED.has(word)) continue
  if (word.length === 1 && word !== 'a' && word !== 'i') continue
  if (word.length === 2 && !COMMON_TWO_LETTER.has(word)) continue
  words.push(word)
}
for (const single of ['a', 'i']) {
  if (!words.includes(single)) words.push(single)
}

export const COMMON_WORDS = new Set(words)

export const WORD_KEYS = new Map()
for (const word of words) {
  const key = [...word].sort().join('')
  const bucket = WORD_KEYS.get(key)
  if (bucket) bucket.push(word)
  else WORD_KEYS.set(key, [word])
}
