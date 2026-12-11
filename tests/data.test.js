// Tests that the bundled word and phrase lists keep the format the loaders
// expect. Each list is credited in NOTICE.md.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

function entries(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
}

function expectNoDuplicates(list) {
  expect(new Set(list).size).toBe(list.length)
}

describe('palindrome lexicon', () => {
  const entriesList = entries(read('src/data/palindrome-lexicon.txt'))

  test('is not empty', () => {
    expect(entriesList.length).toBeGreaterThan(100000)
  })

  test('holds only lowercase words and space-separated phrases', () => {
    const bad = entriesList.filter((entry) => !/^[a-z]+(?: [a-z]+)*$/.test(entry))
    expect(bad).toEqual([])
  })

  test('has no duplicate entries', () => {
    expectNoDuplicates(entriesList)
  })
})

describe('common word list', () => {
  const list = entries(read('src/data/words.txt'))

  test('holds only lowercase single words of at most 14 letters', () => {
    const bad = list.filter((word) => !/^[a-z]{1,14}$/.test(word))
    expect(bad).toEqual([])
  })

  test('holds no one-letter words other than "a" and "i"', () => {
    const singles = list.filter((word) => word.length === 1)
    expect(singles.every((word) => word === 'a' || word === 'i')).toBe(true)
  })

  test('has no duplicate entries', () => {
    expectNoDuplicates(list)
  })
})

describe('curated phrase list', () => {
  const list = entries(read('src/data/phrases.txt'))

  test('is not empty', () => {
    expect(list.length).toBeGreaterThan(0)
  })

  test('holds only two-word lowercase phrases', () => {
    const bad = list.filter((phrase) => !/^[a-z]+ [a-z]+$/.test(phrase))
    expect(bad).toEqual([])
  })

  test('has no duplicate entries', () => {
    expectNoDuplicates(list)
  })
})

describe('palindrome supplement', () => {
  const list = entries(read('src/data/palindrome-supplement.txt'))
  const lexicon = new Set(entries(read('src/data/palindrome-lexicon.txt')))

  test('is sorted and has no duplicate entries', () => {
    expect(list).toEqual([...list].sort())
    expectNoDuplicates(list)
  })

  test('holds only lowercase single-word palindromes', () => {
    const bad = list.filter((word) => !/^[a-z]+$/.test(word) || word !== [...word].reverse().join(''))
    expect(bad).toEqual([])
  })

  test('holds no entry that the main lexicon already has', () => {
    expect(list.filter((word) => lexicon.has(word))).toEqual([])
  })
})

describe('supplemental anagram word list', () => {
  const list = entries(read('public/anagram-words.txt'))

  test('is not empty', () => {
    expect(list.length).toBeGreaterThan(100000)
  })

  test('holds only lowercase words of 3 to 24 letters', () => {
    const bad = list.filter((word) => !/^[a-z]{3,24}$/.test(word))
    expect(bad).toEqual([])
  })

  test('has no duplicate entries', () => {
    expectNoDuplicates(list)
  })
})
