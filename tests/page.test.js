// Tests that index.html still holds every element src/main.js looks up.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

function hasId(id) {
  return new RegExp(`id="${id}"`).test(html)
}

describe('page structure', () => {
  test('loads the app script as a module', () => {
    expect(html).toContain('<script type="module" src="/src/main.js"></script>')
  })

  test('has every element that main.js queries', () => {
    for (const id of ['input', 'clear', 'chips', 'modes', 'status', 'results', 'real-only']) {
      expect(hasId(id)).toBe(true)
    }
    expect(/class="[^"]*filters/.test(html)).toBe(true)
  })

  test('has a mode button for each mode', () => {
    const modes = [...html.matchAll(/data-mode="([a-z]+)"/g)].map((match) => match[1])
    expect(modes).toEqual(['anagram', 'palindrome'])
  })

  test('offers the same example chips as before', () => {
    const values = [...html.matchAll(/data-value="([^"]+)"/g)].map((match) => match[1])
    expect(values).toEqual(['listen', 'taco cat', 'racecar', 'aabb'])
  })

  test('states the page language and viewport', () => {
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('name="viewport"')
    expect(html).toContain('<title>')
  })
})
