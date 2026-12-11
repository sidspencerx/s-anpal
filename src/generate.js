// Pure letter-play logic: no DOM, no side effects.
import {
  ANAGRAM_PHRASE_KEYS,
  ANAGRAM_WORD_KEYS,
  CURATED_PHRASES,
  PHRASE_TEXTS,
  VERIFIED_WORDS,
  getPalindromeKeys,
} from './lexicon.js'
import { PHRASES } from './phrases.js'
import { COMMON_WORDS, WORD_KEYS } from './words.js'

export function normalize(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function isPalindrome(value) {
  const chars = [...value]
  for (let i = 0, j = chars.length - 1; i < j; i += 1, j -= 1) {
    if (chars[i] !== chars[j]) return false
  }
  return true
}

function countLetters(normalized) {
  const counts = new Map()
  for (const ch of normalized) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1)
  }
  return counts
}

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

function sortLetters(value) {
  return [...value].sort(compareText).join('')
}

function addPalindrome(found, seen, entry) {
  const letters = normalize(entry)
  if (!isPalindrome(letters) || seen.has(entry)) return
  seen.add(entry)
  found.push(entry)
}

// Palindromes from the large bundled English lexicon, the common-word index,
// and the curated phrase list. Indexing by sorted letters means each input
// needs one bucket lookup instead of a scan of the whole dictionary.
function findEnglishPalindromes(normalized) {
  const key = [...normalized].sort(compareText).join('')
  const found = []
  const seen = new Set()

  for (const entry of getPalindromeKeys().get(key) ?? []) addPalindrome(found, seen, entry)
  for (const word of WORD_KEYS.get(key) ?? []) addPalindrome(found, seen, word)

  for (const phrase of PHRASES.values()) {
    const letters = normalize(phrase)
    if ([...letters].sort(compareText).join('') !== key) continue
    addPalindrome(found, seen, phrase)
  }

  found.sort((a, b) => {
    const aWords = a.includes(' ') ? 1 : 0
    const bWords = b.includes(' ') ? 1 : 0
    return aWords - bWords || a.length - b.length || compareText(a, b)
  })

  return {
    results: found,
    total: BigInt(found.length),
  }
}

// One word's quality. A large input can check the same word in thousands of
// phrases, so each answer is kept. The word lists do not change after startup.
const wordQualityCache = new Map()

function singleWordQuality(word) {
  let quality = wordQualityCache.get(word)
  if (quality === undefined) {
    quality = COMMON_WORDS.has(word) ? 0 : VERIFIED_WORDS.has(word) ? 1 : 2
    wordQualityCache.set(word, quality)
  }
  return quality
}

// 0: every word is in the common list, 1: every word is in the checked
// lexicon, 2: at least one word comes only from the unchecked Webster list.
export function wordQuality(text) {
  let quality = 0
  let start = 0
  for (;;) {
    const end = text.indexOf(' ', start)
    const word = end === -1 ? text.slice(start) : text.slice(start, end)
    const wordRank = singleWordQuality(word)
    if (wordRank > quality) quality = wordRank
    if (quality === 2 || end === -1) break
    start = end + 1
  }
  return quality
}

function anagramRank(text) {
  const words = text.split(' ')
  let shape
  if (words.length === 1) shape = 1
  else if (CURATED_PHRASES.has(text)) shape = 0
  else shape = 1 + words.length
  return wordQuality(text) * 100 + shape
}

// Ranks every result once, then sorts, because a large input can return tens of
// thousands of phrases. A rank under 200 means the phrase uses only checked
// words, so the checked count comes from the same pass.
function sortAnagrams(found) {
  const ranked = found.map((text) => ({ text, rank: anagramRank(text) }))
  ranked.sort(
    (a, b) => a.rank - b.rank || a.text.length - b.text.length || compareText(a.text, b.text),
  )
  let verified = 0
  const results = ranked.map((entry) => {
    if (entry.rank < 200) verified += 1
    return entry.text
  })
  return { results, verifiedTotal: BigInt(verified) }
}

const MIN_PHRASE_WORD = 3
const MAX_PHRASE_WORDS = 4
// Generated phrases run on inputs of 8 to 16 letters. Below 8 a phrase is
// rarely possible; above 16 the search is slower than typing. Word pairs use
// the full dictionary, while three- and four-word phrases use common words.
const MIN_PAIRING_LETTERS = 8
const MAX_PAIRING_LETTERS = 16

function subtractCounts(counts, subkey) {
  const remaining = new Map(counts)
  for (const ch of subkey) {
    const next = (remaining.get(ch) ?? 0) - 1
    if (next < 0) return null
    remaining.set(ch, next)
  }
  let key = ''
  const entries = [...remaining.entries()].sort((a, b) => compareText(a[0], b[0]))
  for (const [ch, count] of entries) {
    if (count > 0) key += ch.repeat(count)
  }
  return key
}

// Visits every multiset of the input letters once, in sorted-letter form. An
// anagram input has at most 16 letters, so this visits at most 2^16 groups.
function eachSubKey(counts, visit) {
  const entries = [...counts.entries()].sort((a, b) => compareText(a[0], b[0]))
  const chosen = []

  function walk(index) {
    if (index === entries.length) {
      if (chosen.length > 0) visit(chosen.join(''))
      return
    }
    const [ch, max] = entries[index]
    for (let count = 0; count <= max; count += 1) {
      for (let i = 0; i < count; i += 1) chosen.push(ch)
      walk(index + 1)
      for (let i = 0; i < count; i += 1) chosen.pop()
    }
  }

  walk(0)
}

// Shorter words first, then alphabetical, so one phrase is always spelled the
// same way no matter which word the search found first.
function orderPhrase(words) {
  return [...words]
    .sort((a, b) => a.length - b.length || compareText(a, b))
    .join(' ')
}

function addPhrase(words, add) {
  if (words.length < 2 || words.length > MAX_PHRASE_WORDS) return
  const text = orderPhrase(words)
  if (PHRASE_TEXTS.has(text)) return
  if (words.length === 2) {
    const [a, b] = [...words].sort(compareText)
    if (PHRASE_TEXTS.has(`${a} ${b}`) || PHRASE_TEXTS.has(`${b} ${a}`)) return
  }
  add(text)
}

const A_CODE = 97

// Letters as a 26-slot count array, or null when the input holds anything that
// cannot be part of a dictionary word.
function toLetterCounts(counts) {
  const letters = new Int32Array(26)
  let length = 0
  for (const [ch, count] of counts) {
    const code = ch.charCodeAt(0) - A_CODE
    if (code < 0 || code > 25) return null
    letters[code] += count
    length += count
  }
  return { letters, length }
}

function keyOf(letters) {
  let key = ''
  for (let code = 0; code < 26; code += 1) {
    if (letters[code] > 0) key += String.fromCharCode(A_CODE + code).repeat(letters[code])
  }
  return key
}

// Scratch letter counts for keyWithoutText, so a lookup does not allocate.
const scratchLetters = new Int32Array(26)

// The sorted-letter key of `fullKey` without the letters of `subKey`.
function keyWithoutText(fullKey, subKey) {
  scratchLetters.fill(0)
  for (let i = 0; i < fullKey.length; i += 1) scratchLetters[fullKey.charCodeAt(i) - A_CODE] += 1
  for (let i = 0; i < subKey.length; i += 1) {
    const code = subKey.charCodeAt(i) - A_CODE
    scratchLetters[code] -= 1
    if (scratchLetters[code] < 0) return null
  }
  return keyOf(scratchLetters)
}

// Merges two sorted-letter keys into one, or returns null when together they
// need more of a letter than the input has. Two words may share a letter when
// the input has it more than once.
function mergeKeys(inputLetters, first, second) {
  let key = ''
  let i = 0
  let j = 0
  while (i < first.length && j < second.length) {
    const a = first[i]
    const b = second[j]
    if (a < b) {
      key += a
      i += 1
      continue
    }
    if (b < a) {
      key += b
      j += 1
      continue
    }
    let firstCount = 0
    let secondCount = 0
    while (i < first.length && first[i] === a) {
      firstCount += 1
      i += 1
    }
    while (j < second.length && second[j] === a) {
      secondCount += 1
      j += 1
    }
    if (firstCount + secondCount > inputLetters[a.charCodeAt(0) - A_CODE]) return null
    key += a.repeat(firstCount + secondCount)
  }
  return key + first.slice(i) + second.slice(j)
}

// Every common word that can be spelled from the input letters, grouped by
// sorted-letter key and sorted by that key. Only common words are used here:
// with the full lexicon there are far too many three- and four-word
// combinations, and most of them are noise.
function wordCandidates(counts) {
  const candidates = []
  eachSubKey(counts, (subkey) => {
    const bucket = ANAGRAM_WORD_KEYS.get(subkey)
    if (!bucket) return
    const words = bucket.filter(
      (word) => word.length >= MIN_PHRASE_WORD && COMMON_WORDS.has(word),
    )
    if (words.length > 0) candidates.push({ key: subkey, words })
  })
  candidates.sort((a, b) => compareText(a.key, b.key))
  return candidates
}

// Every pair of candidates that fits the input letters together, grouped by the
// sorted-letter key of the letters the two words use together.
function wordPairs(candidates, inputLetters, maxLength) {
  const pairs = new Map()
  for (let i = 0; i < candidates.length; i += 1) {
    const first = candidates[i]
    for (let j = i; j < candidates.length; j += 1) {
      const second = candidates[j]
      if (first.key.length + second.key.length > maxLength) continue
      const key = mergeKeys(inputLetters, first.key, second.key)
      if (key === null) continue
      const bucket = pairs.get(key)
      if (bucket) bucket.push([first, second])
      else pairs.set(key, [[first, second]])
    }
  }
  return pairs
}

// Two-word pairings built from the dictionary words, so a multi-word input can
// find phrases such as "pigs laughter" that are not stored as one entry.
function addPairings(counts, add) {
  eachSubKey(
    counts,
    (subkey) => {
      const firstWords = ANAGRAM_WORD_KEYS.get(subkey)
      if (!firstWords) return
      const complement = subtractCounts(counts, subkey)
      if (!complement || compareText(subkey, complement) >= 0) return
      const secondWords = ANAGRAM_WORD_KEYS.get(complement)
      if (!secondWords) return

      for (const a of firstWords) {
        if (a.length < MIN_PHRASE_WORD) continue
        for (const b of secondWords) {
          if (b.length < MIN_PHRASE_WORD) continue
          addPhrase([a, b], add)
        }
      }
    },
  )
}

// Phrases of three or four common words built from the input letters. The word
// pairs are found once, then combined with one word or with one more pair, so
// the work follows the number of phrases instead of the number of word groups.
// There is no cut-off: every phrase the common word list can spell is returned.
function addLongPhrases(counts, add) {
  const input = toLetterCounts(counts)
  if (!input) return

  const candidates = wordCandidates(counts)
  if (candidates.length === 0) return

  const inputKey = keyOf(input.letters)
  const pairs = wordPairs(candidates, input.letters, input.length - MIN_PHRASE_WORD)

  // Three words: one word, then a pair. The first word holds the lowest key, so
  // each group of words is added once.
  for (const first of candidates) {
    if (first.key.length > input.length - MIN_PHRASE_WORD * 2) continue
    const restKey = keyWithoutText(inputKey, first.key)
    const rest = restKey === null ? undefined : pairs.get(restKey)
    if (!rest) continue
    for (const [second, third] of rest) {
      if (compareText(first.key, second.key) > 0) continue
      for (const a of first.words) {
        for (const b of second.words) {
          for (const c of third.words) addPhrase([a, b, c], add)
        }
      }
    }
  }

  // Four words: two pairs. The keys of the second pair never go below the keys
  // of the first pair, so each group of words is added once.
  for (const [unionKey, list] of pairs) {
    if (unionKey.length > input.length - MIN_PHRASE_WORD * 2) continue
    const restKey = keyWithoutText(inputKey, unionKey)
    const rest = restKey === null ? undefined : pairs.get(restKey)
    if (!rest) continue
    for (const [first, second] of list) {
      for (const [third, fourth] of rest) {
        if (compareText(second.key, third.key) > 0) continue
        for (const a of first.words) {
          for (const b of second.words) {
            for (const c of third.words) {
              for (const d of fourth.words) addPhrase([a, b, c, d], add)
            }
          }
        }
      }
    }
  }
}

// Word pairs and phrases of up to four words for one input.
function addWordPhrases(counts, add) {
  addPairings(counts, add)
  addLongPhrases(counts, add)
}

// Only words and phrases that use every input letter exactly once. The input
// also gets phrases of up to four words.
function findEnglishAnagrams(normalized, counts, allowPairings) {
  const key = sortLetters(normalized)
  const found = []
  const seen = new Set()

  function add(text) {
    const lower = text.toLowerCase()
    if (seen.has(lower)) return
    seen.add(lower)
    found.push(text)
  }

  for (const word of ANAGRAM_WORD_KEYS.get(key) ?? []) add(word)
  for (const phrase of ANAGRAM_PHRASE_KEYS.get(key) ?? []) add(phrase)
  if (allowPairings) addWordPhrases(counts, add)

  const { results, verifiedTotal } = sortAnagrams(found)

  return {
    results,
    total: BigInt(results.length),
    verifiedTotal,
  }
}

export function analyzePalindromes(raw) {
  const normalized = normalize(raw)
  if (!normalized) {
    return { kind: 'empty', normalized }
  }

  const counts = countLetters(normalized)

  const oddLetters = []
  for (const [ch, count] of counts) {
    if (count % 2 === 1) oddLetters.push(ch)
  }
  oddLetters.sort()

  const palindrome = isPalindrome(normalized)

  if (oddLetters.length > 1) {
    return {
      kind: 'impossible',
      normalized,
      counts,
      oddLetters,
      palindrome,
      length: normalized.length,
    }
  }

  const { results, total } = findEnglishPalindromes(normalized)

  return {
    kind: 'possible',
    normalized,
    counts,
    oddLetters,
    palindrome,
    length: normalized.length,
    total,
    results,
  }
}

export function analyzeAnagrams(raw) {
  const normalized = normalize(raw)
  if (!normalized) {
    return { kind: 'empty', normalized }
  }

  const counts = countLetters(normalized)
  const allowPairings =
    normalized.length >= MIN_PAIRING_LETTERS && normalized.length <= MAX_PAIRING_LETTERS
  const { results, total, verifiedTotal } = findEnglishAnagrams(normalized, counts, allowPairings)

  return {
    kind: 'anagrams',
    normalized,
    counts,
    length: normalized.length,
    results,
    total,
    verifiedTotal,
  }
}

export function formatCount(value) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function joinList(items) {
  if (items.length === 0) return ''
  if (items.length === 1) return items[0]
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}
