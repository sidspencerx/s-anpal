// Large English lexicon for both modes. The data is derived from Open English
// WordNet 2025, the English Open Word List, a public-domain Webster's word
// list, and Wiktionary's English palindrome appendix; see NOTICE.md.
//
// Entries are indexed by sorted letters so a lookup is one map access. Single
// words and phrases share the palindrome index, while the anagram indexes keep
// words and dictionary phrases separate.
import lexiconText from './data/palindrome-lexicon.txt?raw'
import supplementText from './data/palindrome-supplement.txt?raw'
import { PHRASES } from './phrases.js'
import { COMMON_TWO_LETTER, WORD_KEYS } from './words.js'

const VALID_ENTRY = /^[a-z]+(?: [a-z]+)*$/

// Counting sort over a-z. It builds the same canonical key as sorting the
// letters, but stays fast for the large word lists.
function sortLetters(value) {
  const counts = new Uint8Array(26)
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code >= 97 && code <= 122) counts[code - 97] += 1
  }
  let key = ''
  for (let i = 0; i < 26; i += 1) {
    const n = counts[i]
    if (n) key += String.fromCharCode(97 + i).repeat(n)
  }
  return key
}

function addTo(map, key, value) {
  const bucket = map.get(key)
  if (bucket) bucket.push(value)
  else map.set(key, [value])
}

function entriesFrom(text) {
  const entries = []
  for (const line of text.split('\n')) {
    const entry = line.trim().toLowerCase()
    if (!entry || entry.startsWith('#') || !VALID_ENTRY.test(entry)) continue
    entries.push(entry)
  }
  return entries
}

function simpleWords(text) {
  const words = []
  for (const line of text.split('\n')) {
    const word = line.trim()
    if (!word || word.charCodeAt(0) === 35) continue
    words.push(word)
  }
  return words
}

const entries = [...entriesFrom(lexiconText), ...entriesFrom(supplementText)]
const seenEntries = new Set()
const uniqueEntries = []
const lexiconWords = []
const lexiconPhrases = []

for (const entry of entries) {
  if (seenEntries.has(entry)) continue
  seenEntries.add(entry)
  uniqueEntries.push(entry)

  if (entry.includes(' ')) lexiconPhrases.push(entry)
  else lexiconWords.push(entry)
}

// The palindrome check runs on the original lexicon only, so the extra anagram
// vocabulary cannot change the verified palindrome results. The index is built
// on the first palindrome lookup, because anagrams are the main feature.
let palindromeKeys = null

export function getPalindromeKeys() {
  if (!palindromeKeys) {
    palindromeKeys = new Map()
    for (const entry of uniqueEntries) {
      addTo(palindromeKeys, sortLetters(entry.replace(/ /g, '')), entry)
    }
  }
  return palindromeKeys
}

// Words from the checked sources: the common list and the cleaned lexicon.
// Words from the fetched Webster list are not added here, because that list
// also holds proper nouns, old spellings and scan errors.
export const VERIFIED_WORDS = new Set()

// Common words are added first so familiar answers lead each bucket. The large
// lexicon then fills in the rest of the dictionary.
export const ANAGRAM_WORD_KEYS = new Map()
const seenWords = new Set()

function addWord(word, checked = true) {
  if (word.length === 1 && word !== 'a' && word !== 'i') return
  if (word.length === 2 && !COMMON_TWO_LETTER.has(word)) return
  const key = sortLetters(word)
  const bucket = ANAGRAM_WORD_KEYS.get(key)
  if (seenWords.has(word)) return
  seenWords.add(word)
  if (checked) VERIFIED_WORDS.add(word)
  if (bucket) bucket.push(word)
  else ANAGRAM_WORD_KEYS.set(key, [word])
}

for (const bucket of WORD_KEYS.values()) {
  for (const word of bucket) addWord(word)
}
for (const word of lexiconWords) addWord(word)

// Curated phrases come first, then every dictionary phrase, whatever its
// length. Phrases are still matched by their whole set of letters.
export const ANAGRAM_PHRASE_KEYS = new Map()
export const CURATED_PHRASES = new Set([...PHRASES.values()])
const seenPhrases = new Set()

function addPhrase(phrase, checked = true) {
  const key = sortLetters(phrase.replace(/ /g, ''))
  if (seenPhrases.has(phrase)) return
  seenPhrases.add(phrase)
  if (checked) {
    for (const word of phrase.split(' ')) VERIFIED_WORDS.add(word)
  }
  addTo(ANAGRAM_PHRASE_KEYS, key, phrase)
}

for (const phrase of PHRASES.values()) addPhrase(phrase)
for (const phrase of lexiconPhrases) addPhrase(phrase)

// Every stored phrase text, used to keep generated word pairings from repeating
// a phrase the dictionary already has.
export const PHRASE_TEXTS = seenPhrases

// The large public-domain word list is a static asset fetched after the first
// paint. Until it arrives, anagram lookups use the sources above. The file is
// already lowercase a-z with no punctuation, so it skips entry validation.
export const extendedDictionary = {
  loading: false,
  ready: false,
  failed: false,
}

const INGEST_BATCH = 20000

function nextTask() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

// Adds the fetched words in small batches so the page stays responsive while
// the index grows.
export async function addExtendedWords(text) {
  const words = simpleWords(text)
  for (let start = 0; start < words.length; start += INGEST_BATCH) {
    const end = Math.min(start + INGEST_BATCH, words.length)
    for (let i = start; i < end; i += 1) addWord(words[i], false)
    await nextTask()
  }
  extendedDictionary.ready = true
  extendedDictionary.loading = false
}

export async function loadExtendedDictionary(url) {
  extendedDictionary.loading = true
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    await addExtendedWords(await response.text())
  } catch {
    extendedDictionary.failed = true
    extendedDictionary.loading = false
  }
}
