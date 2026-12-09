import './style.css'
import { analyzeAnagrams, analyzePalindromes, formatCount, joinList } from './generate.js'

const MAX_RESULTS = 200
const COPY_FEEDBACK_MS = 1400

let mode = 'palindrome'

const input = document.querySelector('#input')
const clearButton = document.querySelector('#clear')
const chips = document.querySelector('#chips')
const modes = document.querySelector('#modes')
const modeButtons = modes.querySelectorAll('.mode')
const status = document.querySelector('#status')
const results = document.querySelector('#results')

function debounce(fn, delay) {
  let timer
  const debounced = (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
  debounced.cancel = () => clearTimeout(timer)
  return debounced
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function modeWords(currentMode) {
  return currentMode === 'anagram'
    ? { one: 'distinct anagram', many: 'distinct anagrams', copy: 'anagrams', truncation: 'anagrams' }
    : {
        one: 'possible palindrome',
        many: 'possible palindromes',
        copy: 'palindromes',
        truncation: 'possible palindromes',
      }
}

function renderEmpty(currentMode) {
  const empty = element('div', 'empty')
  empty.append(
    element(
      'p',
      '',
      currentMode === 'anagram'
        ? 'Type a word or phrase above to find every anagram hidden in its letters.'
        : 'Type a word or phrase above to find every palindrome hidden in its letters.',
    ),
  )
  return empty
}

function renderLetters(counts) {
  const letters = element('p', 'letters')
  const entries = [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  letters.append(
    element('span', 'letters-label', 'Letters used'),
    ' ',
    element('span', 'letters-list', entries.map(([ch, count]) => `${ch}×${count}`).join(' · ')),
  )
  return letters
}

function renderVerdict() {
  return element('p', 'verdict', '✓ Already a palindrome — it reads the same both ways.')
}

function renderImpossible(analysis) {
  const error = element('div', 'error')
  error.append(
    element('p', 'error-title', 'No palindrome is possible'),
    element(
      'p',
      '',
      `The letters ${joinList(analysis.oddLetters)} each appear an odd number of times. A palindrome can have at most one letter with an odd count.`,
    ),
  )
  return error
}

function renderSummary(analysis, currentMode) {
  const words = modeWords(currentMode)
  const summary = element('div', 'summary')
  const count = element('p', 'summary-count')
  const detail = element(
    'span',
    'summary-detail',
    `from ${analysis.length} ${analysis.length === 1 ? 'letter' : 'letters'}`,
  )

  count.append(
    element('strong', '', formatCount(analysis.total)),
    ` ${analysis.total === 1n ? words.one : words.many} `,
    detail,
  )

  const copyAll = element('button', 'copy-all', 'Copy all')
  copyAll.type = 'button'
  copyAll.title = `Copy the ${words.copy} listed below`

  let timer
  copyAll.addEventListener('click', async () => {
    const ok = await copyText(analysis.results.join('\n'))
    copyAll.textContent = ok ? 'Copied!' : 'Copy failed'
    copyAll.classList.toggle('copied', ok)
    clearTimeout(timer)
    timer = setTimeout(() => {
      copyAll.textContent = 'Copy all'
      copyAll.classList.remove('copied')
    }, COPY_FEEDBACK_MS)
  })

  summary.append(count, copyAll)
  return summary
}

function renderResults(analysis) {
  const grid = element('div', 'results')

  for (const result of analysis.results) {
    const card = element('button', 'result-card')
    card.type = 'button'
    card.setAttribute('aria-label', `Copy ${result}`)

    const hint = element('span', 'copy-hint', 'Copy')
    card.append(element('code', '', result), hint)

    let timer
    card.addEventListener('click', async () => {
      const ok = await copyText(result)
      hint.textContent = ok ? 'Copied' : 'Copy failed'
      card.classList.toggle('copied', ok)
      clearTimeout(timer)
      timer = setTimeout(() => {
        hint.textContent = 'Copy'
        card.classList.remove('copied')
      }, COPY_FEEDBACK_MS)
    })

    grid.append(card)
  }

  return grid
}

function render(analysis, currentMode) {
  status.replaceChildren()
  results.replaceChildren()

  if (analysis.kind === 'empty') {
    status.append(renderEmpty(currentMode))
    return
  }

  status.append(renderLetters(analysis.counts))

  if (analysis.kind === 'possible' && analysis.palindrome) {
    status.append(renderVerdict())
  }

  if (analysis.kind === 'impossible') {
    status.append(renderImpossible(analysis))
    return
  }

  const words = modeWords(currentMode)
  status.append(renderSummary(analysis, currentMode))
  results.append(renderResults(analysis))

  if (analysis.truncated) {
    results.append(
      element(
        'p',
        'truncation',
        `Showing the first ${analysis.results.length} of ${formatCount(analysis.total)} ${words.truncation}.`,
      ),
    )
  }
}

function update() {
  const analysis =
    mode === 'anagram'
      ? analyzeAnagrams(input.value, MAX_RESULTS)
      : analyzePalindromes(input.value, MAX_RESULTS)
  render(analysis, mode)
}

const debouncedUpdate = debounce(update, 150)

input.addEventListener('input', debouncedUpdate)
input.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return
  event.preventDefault()
  debouncedUpdate.cancel()
  update()
})

clearButton.addEventListener('click', () => {
  debouncedUpdate.cancel()
  input.value = ''
  update()
  input.focus()
})

chips.addEventListener('click', (event) => {
  const chip = event.target.closest('.chip')
  if (!chip) return
  debouncedUpdate.cancel()
  input.value = chip.dataset.value
  update()
  input.focus()
})

modes.addEventListener('click', (event) => {
  const button = event.target.closest('.mode')
  if (!button || button.dataset.mode === mode) return
  mode = button.dataset.mode
  for (const other of modeButtons) {
    other.setAttribute('aria-pressed', String(other.dataset.mode === mode))
  }
  debouncedUpdate.cancel()
  update()
})

update()
