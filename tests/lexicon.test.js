// Tests for the letter indexes and the fetched word list in src/lexicon.js.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  ANAGRAM_PHRASE_KEYS,
  ANAGRAM_WORD_KEYS,
  PHRASE_TEXTS,
  VERIFIED_WORDS,
  addExtendedWords,
  extendedDictionary,
  getPalindromeKeys,
  loadExtendedDictionary,
} from '../src/lexicon.js'
import { analyzeAnagrams, wordQuality } from '../src/generate.js'

const realFetch = globalThis.fetch

function sortedLetters(value) {
  return [...value].sort().join('')
}

function stubFetch(impl) {
  globalThis.fetch = impl
}

beforeEach(() => {
  extendedDictionary.loading = false
  extendedDictionary.ready = false
  extendedDictionary.failed = false
})

afterEach(() => {
  globalThis.fetch = realFetch
  extendedDictionary.loading = false
  extendedDictionary.ready = false
  extendedDictionary.failed = false
})

describe('word index', () => {
  test('stores familiar words under their sorted letters', () => {
    expect(ANAGRAM_WORD_KEYS.get(sortedLetters('listen'))).toEqual([
      'enlist',
      'listen',
      'silent',
      'tinsel',
      'inlets',
    ])
  })

  test('marks bundled dictionary words as verified', () => {
    expect(VERIFIED_WORDS.has('listen')).toBe(true)
    expect(VERIFIED_WORDS.has('silent')).toBe(true)
    expect(VERIFIED_WORDS.has('qzxqzx')).toBe(false)
  })

  test('keeps two-letter words limited to the common list', () => {
    const twoLetter = [...ANAGRAM_WORD_KEYS.values()]
      .flat()
      .filter((word) => word.length === 2)
    expect(twoLetter).toContain('am')
    expect(twoLetter).toContain('ox')
    expect(twoLetter).not.toContain('aa')
  })
})

describe('phrase index', () => {
  test('stores curated phrases under their letters without spaces', () => {
    expect(ANAGRAM_PHRASE_KEYS.get(sortedLetters('tacocat'))).toContain('taco cat')
    expect(ANAGRAM_PHRASE_KEYS.get(sortedLetters('dirtyroom'))).toContain('dirty room')
  })

  test('lists each stored phrase text once', () => {
    expect(PHRASE_TEXTS.has('taco cat')).toBe(true)
    expect(PHRASE_TEXTS.has('race car')).toBe(true)
    expect(PHRASE_TEXTS.has('not a real phrase here')).toBe(false)
  })
})

describe('palindrome index', () => {
  test('indexes single words and phrases by their letters', () => {
    const keys = getPalindromeKeys()
    expect(keys.get(sortedLetters('racecar'))).toContain('racecar')
    expect(keys.get(sortedLetters('racecar'))).toContain('race car')
  })

  test('returns the same map on every call', () => {
    expect(getPalindromeKeys()).toBe(getPalindromeKeys())
  })
})

describe('addExtendedWords', () => {
  test('adds fetched words as unverified results', async () => {
    const word = 'qzxqjv'
    expect(ANAGRAM_WORD_KEYS.get(sortedLetters(word))).toBeUndefined()

    await addExtendedWords(`${word}\n`)

    expect(ANAGRAM_WORD_KEYS.get(sortedLetters(word))).toContain(word)
    expect(VERIFIED_WORDS.has(word)).toBe(false)
    expect(wordQuality(word)).toBe(2)
    expect(extendedDictionary.ready).toBe(true)
    expect(extendedDictionary.loading).toBe(false)
  })

  test('shows the fetched word in anagram results but not in the checked count', async () => {
    await addExtendedWords('qzxqjv\n')

    const analysis = analyzeAnagrams('qzxqjv')
    expect(analysis.results).toContain('qzxqjv')
    expect(analysis.total).toBe(1n)
    expect(analysis.verifiedTotal).toBe(0n)
  })

  test('ignores comment lines and blank lines', async () => {
    await addExtendedWords('# zzxxqj\n\nzzxxqj\n')
    expect(ANAGRAM_WORD_KEYS.get(sortedLetters('zzxxqj'))).toEqual(['zzxxqj'])
  })
})

describe('loadExtendedDictionary', () => {
  test('sets ready when the download works', async () => {
    stubFetch(async () => ({ ok: true, text: async () => 'vvxxzj\n' }))

    await loadExtendedDictionary('/anagram-words.txt')

    expect(ANAGRAM_WORD_KEYS.get(sortedLetters('vvxxzj'))).toContain('vvxxzj')
    expect(extendedDictionary.ready).toBe(true)
    expect(extendedDictionary.failed).toBe(false)
    expect(extendedDictionary.loading).toBe(false)
  })

  test('sets failed on an HTTP error and keeps the built-in list', async () => {
    stubFetch(async () => ({ ok: false, status: 404, text: async () => '' }))

    await loadExtendedDictionary('/missing.txt')

    expect(extendedDictionary.failed).toBe(true)
    expect(extendedDictionary.ready).toBe(false)
    expect(extendedDictionary.loading).toBe(false)
  })

  test('sets failed when the network request rejects', async () => {
    stubFetch(async () => {
      throw new Error('offline')
    })

    await loadExtendedDictionary('/anagram-words.txt')

    expect(extendedDictionary.failed).toBe(true)
    expect(extendedDictionary.ready).toBe(false)
    expect(extendedDictionary.loading).toBe(false)
  })
})
