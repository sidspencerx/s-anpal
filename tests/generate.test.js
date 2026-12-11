// Tests for the pure letter-play logic in src/generate.js.
import { describe, expect, test } from 'bun:test'
import {
  analyzeAnagrams,
  analyzePalindromes,
  formatCount,
  isPalindrome,
  joinList,
  normalize,
  wordQuality,
} from '../src/generate.js'
import { VERIFIED_WORDS } from '../src/lexicon.js'
import { COMMON_WORDS } from '../src/words.js'

function sortedLetters(value) {
  return [...value].sort().join('')
}

describe('normalize', () => {
  test('lowercases and drops spaces and punctuation', () => {
    expect(normalize('Hello, World!')).toBe('helloworld')
    expect(normalize('taco cat')).toBe('tacocat')
    expect(normalize('extra   space')).toBe('extraspace')
  })

  test('keeps digits and accented letters', () => {
    expect(normalize('a1b 2')).toBe('a1b2')
    expect(normalize('Ünïcode Łódź')).toBe('ünïcodełódź')
  })

  test('returns an empty string when nothing is left', () => {
    expect(normalize('')).toBe('')
    expect(normalize('   ')).toBe('')
    expect(normalize('?!…')).toBe('')
    expect(normalize('🎉')).toBe('')
  })
})

describe('isPalindrome', () => {
  test('accepts values that read the same both ways', () => {
    expect(isPalindrome('racecar')).toBe(true)
    expect(isPalindrome('a')).toBe(true)
    expect(isPalindrome('')).toBe(true)
  })

  test('rejects values that do not', () => {
    expect(isPalindrome('ab')).toBe(false)
    expect(isPalindrome('abca')).toBe(false)
  })

  test('compares characters as given, so case matters', () => {
    expect(isPalindrome('Racecar')).toBe(false)
  })
})

describe('formatCount', () => {
  test('adds thousands separators to bigint counts', () => {
    expect(formatCount(0n)).toBe('0')
    expect(formatCount(999n)).toBe('999')
    expect(formatCount(1000n)).toBe('1,000')
    expect(formatCount(1234567n)).toBe('1,234,567')
  })
})

describe('joinList', () => {
  test('joins with the right separators', () => {
    expect(joinList([])).toBe('')
    expect(joinList(['a'])).toBe('a')
    expect(joinList(['a', 'b'])).toBe('a and b')
    expect(joinList(['a', 'b', 'c'])).toBe('a, b and c')
  })
})

describe('wordQuality', () => {
  test('ranks common words first', () => {
    expect(wordQuality('listen')).toBe(0)
    expect(wordQuality('taco cat')).toBe(0)
  })

  test('ranks checked but uncommon words next', () => {
    const verifiedOnly = [...VERIFIED_WORDS].find(
      (word) => !word.includes(' ') && !COMMON_WORDS.has(word),
    )
    expect(verifiedOnly).toBeDefined()
    expect(wordQuality(verifiedOnly)).toBe(1)
  })

  test('marks words outside the checked sources as unverified', () => {
    expect(wordQuality('qzxqzx')).toBe(2)
  })
})

describe('analyzeAnagrams', () => {
  test('returns an empty result for input without letters or digits', () => {
    const analysis = analyzeAnagrams('')
    expect(analysis.kind).toBe('empty')
    expect(analysis.normalized).toBe('')

    expect(analyzeAnagrams('!!!').kind).toBe('empty')
    expect(analyzeAnagrams('  ').kind).toBe('empty')
  })

  test('finds every anagram of "listen"', () => {
    const analysis = analyzeAnagrams('listen')

    expect(analysis.kind).toBe('anagrams')
    expect(analysis.normalized).toBe('listen')
    expect(analysis.length).toBe(6)
    expect(analysis.results).toEqual(['enlist', 'listen', 'silent', 'tinsel', 'inlets'])
    expect(analysis.total).toBe(5n)
    expect(analysis.verifiedTotal).toBe(5n)
  })

  test('ignores case, spaces and punctuation in the input', () => {
    expect(analyzeAnagrams('Listen!').results).toEqual(analyzeAnagrams('listen').results)
    expect(analyzeAnagrams('SILENT').results).toEqual(analyzeAnagrams('silent').results)
  })

  test('returns only words made from every input letter exactly once', () => {
    const analysis = analyzeAnagrams('dormitory')
    const key = sortedLetters(analysis.normalized)

    expect(analysis.results.length).toBeGreaterThan(0)
    for (const result of analysis.results) {
      expect(sortedLetters(normalize(result))).toBe(key)
    }
  })

  test('keeps the curated phrase ahead of the single word', () => {
    const results = analyzeAnagrams('dormitory').results
    expect(results[0]).toBe('dirty room')
    expect(results).toContain('dormitory')
  })

  test('counts results as bigints that match the list length', () => {
    const analysis = analyzeAnagrams('dormitory')
    expect(analysis.total).toBe(BigInt(analysis.results.length))
    expect(analysis.verifiedTotal <= analysis.total).toBe(true)
  })

  test('can pair two dictionary words for a phrase input', () => {
    const results = analyzeAnagrams('pigs laughter').results
    expect(results).toContain('pigs laughter')
    expect(results).toContain('pig slaughter')
  })

  test('can build a three-word phrase', () => {
    const results = analyzeAnagrams('big red fox').results
    expect(results).toContain('big fox red')
  })

  test('can build a four-word phrase', () => {
    const results = analyzeAnagrams('big red fox owl').results
    expect(results).toContain('big fox low red')
  })

  test('stops at four words', () => {
    const results = analyzeAnagrams('cat dog sun hen').results

    expect(results.some((result) => result.split(' ').length === 4)).toBe(true)
    expect(results.every((result) => result.split(' ').length <= 4)).toBe(true)
  })

  test('uses every input letter once in each three- and four-word phrase', () => {
    const analysis = analyzeAnagrams('big red fox owl')
    const key = sortedLetters(analysis.normalized)
    const long = analysis.results.filter((result) => result.split(' ').length >= 3)

    expect(long.length).toBeGreaterThan(0)
    for (const result of long) {
      expect(sortedLetters(normalize(result))).toBe(key)
    }
  })

  test('returns no duplicate phrase and never more than four words', () => {
    const results = analyzeAnagrams('big red fox owl').results
    const seen = new Set()

    for (const result of results) {
      const lower = result.toLowerCase()
      expect(seen.has(lower)).toBe(false)
      expect(result.split(' ').length).toBeLessThanOrEqual(4)
      seen.add(lower)
    }
  })

  test('finds four-word phrases in a sixteen-letter input', () => {
    const analysis = analyzeAnagrams('the quick brown fox')

    expect(analysis.total).toBeGreaterThan(20n)
    expect(analysis.results.some((result) => result.split(' ').length === 4)).toBe(true)
    for (const result of analysis.results) {
      expect(sortedLetters(normalize(result))).toBe(sortedLetters(analysis.normalized))
    }
  })

  test('builds three- and four-word phrases from common words only', () => {
    const long = analyzeAnagrams('schoolmaster').results.filter(
      (result) => result.split(' ').length >= 3,
    )

    expect(long.length).toBeGreaterThan(0)
    for (const result of long) {
      for (const word of result.split(' ')) expect(COMMON_WORDS.has(word)).toBe(true)
    }
  })

  test('sorts results by word quality first', () => {
    const analysis = analyzeAnagrams('schoolmaster')
    let seenUnverified = false
    for (const result of analysis.results) {
      if (wordQuality(result) === 2) seenUnverified = true
      else expect(seenUnverified).toBe(false)
    }
  })
})

describe('analyzePalindromes', () => {
  test('returns an empty result for input without letters or digits', () => {
    expect(analyzePalindromes('').kind).toBe('empty')
    expect(analyzePalindromes('...').kind).toBe('empty')
  })

  test('lists palindrome words before phrases for "racecar"', () => {
    const analysis = analyzePalindromes('racecar')

    expect(analysis.kind).toBe('possible')
    expect(analysis.palindrome).toBe(true)
    expect(analysis.oddLetters).toEqual(['e'])
    expect(analysis.length).toBe(7)
    expect(analysis.results).toEqual(['racecar', 'race car'])
    expect(analysis.total).toBe(2n)
  })

  test('finds palindromes hidden in other letters', () => {
    const results = analyzePalindromes('taco cat').results
    expect(results).toContain('tacocat')
    expect(results).toContain('taco cat')
  })

  test('accepts a phrase palindrome and reports it', () => {
    const analysis = analyzePalindromes('A man, a plan, a canal: Panama')
    expect(analysis.kind).toBe('possible')
    expect(analysis.normalized).toBe('amanaplanacanalpanama')
    expect(analysis.palindrome).toBe(true)
  })

  test('reports an impossible input with its odd-count letters', () => {
    const analysis = analyzePalindromes('abc')

    expect(analysis.kind).toBe('impossible')
    expect(analysis.oddLetters).toEqual(['a', 'b', 'c'])
    expect(analysis.palindrome).toBe(false)
    expect(analysis.length).toBe(3)
    expect(analysis.results).toBeUndefined()
  })

  test('allows at most one letter with an odd count', () => {
    expect(analyzePalindromes('aabbc').kind).toBe('possible')
    expect(analyzePalindromes('aabbccdd').oddLetters).toEqual([])
    expect(analyzePalindromes('dormitory').kind).toBe('impossible')
  })

  test('returns only words and phrases that use every input letter', () => {
    const analysis = analyzePalindromes('racecar')
    const key = sortedLetters(analysis.normalized)

    expect(analysis.kind).toBe('possible')
    expect(analysis.results.length).toBeGreaterThan(0)
    for (const result of analysis.results) {
      expect(sortedLetters(normalize(result))).toBe(key)
      expect(isPalindrome(normalize(result))).toBe(true)
    }
  })
})
