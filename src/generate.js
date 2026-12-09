// Pure letter-play logic: no DOM, no data files, no side effects.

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

// n! / ∏ count! — the number of distinct arrangements of the letters.
function letterTotal(counts) {
  let length = 0
  for (const count of counts.values()) length += count

  let total = 1n
  for (let i = 2; i <= length; i += 1) total *= BigInt(i)
  for (const count of counts.values()) {
    for (let i = 2; i <= count; i += 1) total /= BigInt(i)
  }
  return total
}

// Backtracking over the letter counts. Every arrangement is distinct and uses
// all of the letters, and it stops as soon as the limit is reached.
function arrangements(counts, limit) {
  const entries = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => compareText(a[0], b[0]))
  const remaining = new Map(entries)
  const length = entries.reduce((sum, [, count]) => sum + count, 0)
  const chars = []
  const results = []

  function walk() {
    if (results.length >= limit) return
    if (chars.length === length) {
      results.push(chars.join(''))
      return
    }
    for (const [ch] of entries) {
      const left = remaining.get(ch)
      if (left === 0) continue
      remaining.set(ch, left - 1)
      chars.push(ch)
      walk()
      chars.pop()
      remaining.set(ch, left)
      if (results.length >= limit) return
    }
  }

  walk()
  return results
}

export function analyzeAnagrams(raw, limit = 200) {
  const normalized = normalize(raw)
  if (!normalized) {
    return { kind: 'empty', normalized }
  }

  const counts = countLetters(normalized)
  const total = letterTotal(counts)

  return {
    kind: 'anagrams',
    normalized,
    counts,
    length: normalized.length,
    total,
    results: arrangements(counts, limit),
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

  // Each palindrome is one half of the letters, the odd letter in the middle,
  // and the reversed half. The total is the number of distinct halves.
  const half = new Map()
  for (const [ch, count] of counts) {
    if (count >= 2) half.set(ch, Math.floor(count / 2))
  }
  const middle = oddLetters.length === 1 ? oddLetters[0] : ''
  const total = letterTotal(half)
  const results = arrangements(half, limit).map((first) => {
    return `${first}${middle}${[...first].reverse().join('')}`
  })

  return {
    kind: 'possible',
    normalized,
    counts,
    oddLetters,
    palindrome,
    length: normalized.length,
    total,
    results,
    truncated: total > BigInt(limit),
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
