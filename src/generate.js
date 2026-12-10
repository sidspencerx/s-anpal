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
function findEnglishPalindromes(normalized, limit) {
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
    results: found.slice(0, limit),
    total: BigInt(found.length),
    truncated: found.length > limit,
  }
}

// 0: every word is in the common list, 1: every word is in the checked
// lexicon, 2: at least one word comes only from the unchecked Webster list.
export function wordQuality(text) {
  const words = text.split(' ')
  if (words.every((word) => COMMON_WORDS.has(word))) return 0
  if (words.every((word) => VERIFIED_WORDS.has(word))) return 1
  return 2
}

function anagramRank(text) {
  const words = text.split(' ')
  let shape
  if (words.length === 1) shape = 1
  else if (CURATED_PHRASES.has(text)) shape = 0
  else shape = 2 + (words.length - 2)
  return wordQuality(text) * 100 + shape
}

function compareAnagrams(a, b) {
  return anagramRank(a) - anagramRank(b) || a.length - b.length || compareText(a, b)
}

const MIN_PAIR_WORD = 3
const MIN_PAIRING_LETTERS = 8
const MAX_PAIRING_LETTERS = 16
const PAIRING_BUDGET = 200000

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

// Visits every multiset of the input letters once, in sorted-letter form.
function eachSubKey(counts, visit, budget) {
  const entries = [...counts.entries()].sort((a, b) => compareText(a[0], b[0]))
  const chosen = []
  let visited = 0

  function walk(index) {
    if (visited >= budget) return
    if (index === entries.length) {
      visited += 1
      if (chosen.length > 0) visit(chosen.join(''))
      return
    }
    const [ch, max] = entries[index]
    for (let count = 0; count <= max && visited < budget; count += 1) {
      for (let i = 0; i < count; i += 1) chosen.push(ch)
      walk(index + 1)
      for (let i = 0; i < count; i += 1) chosen.pop()
    }
  }

  walk(0)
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
        if (a.length < MIN_PAIR_WORD) continue
        for (const b of secondWords) {
          if (b.length < MIN_PAIR_WORD) continue
          const aFirst =
            a.length < b.length || (a.length === b.length && compareText(a, b) <= 0)
          const first = aFirst ? a : b
          const second = aFirst ? b : a
          if (PHRASE_TEXTS.has(`${first} ${second}`) || PHRASE_TEXTS.has(`${second} ${first}`)) continue
          add(`${first} ${second}`)
        }
      }
    },
    PAIRING_BUDGET,
  )
}

// Only words and phrases that use every input letter exactly once. The input
// also gets two-word pairings of dictionary words.
function findEnglishAnagrams(normalized, counts, limit, allowPairings) {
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
  if (allowPairings) addPairings(counts, add)

  found.sort(compareAnagrams)
  const total = BigInt(found.length)
  const verifiedTotal = BigInt(found.filter((text) => wordQuality(text) < 2).length)

  return {
    results: found.slice(0, limit),
    total,
    verifiedTotal,
    truncated: total > BigInt(limit),
  }
}

export function analyzePalindromes(raw, limit = 200) {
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

  const { results, total, truncated } = findEnglishPalindromes(normalized, limit)

  return {
    kind: 'possible',
    normalized,
    counts,
    oddLetters,
    palindrome,
    length: normalized.length,
    total,
    results,
    truncated,
  }
}

export function analyzeAnagrams(raw, limit = 200) {
  const normalized = normalize(raw)
  if (!normalized) {
    return { kind: 'empty', normalized }
  }

  const counts = countLetters(normalized)
  const allowPairings =
    normalized.length >= MIN_PAIRING_LETTERS && normalized.length <= MAX_PAIRING_LETTERS
  const { results, total, verifiedTotal, truncated } = findEnglishAnagrams(
    normalized,
    counts,
    limit,
    allowPairings,
  )

  return {
    kind: 'anagrams',
    normalized,
    counts,
    length: normalized.length,
    results,
    total,
    verifiedTotal,
    truncated,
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
